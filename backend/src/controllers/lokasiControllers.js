const supabase = require('../config/supabase');
const { kirimGalat, galat, hpValid, bersihHp } = require('../utils/bantu');

// Pencarian alamat & reverse geocoding lewat OpenStreetMap Nominatim (gratis, tanpa API key).
// Browser tidak memanggil Nominatim langsung: server menambah User-Agent (wajib menurut kebijakan Nominatim)
// dan membatasi laju permintaan (lihat lokasiRoutes.js).
const NOMINATIM = 'https://nominatim.openstreetmap.org';
const UA = 'AISANCE-tugas-kuliah/1.0 (proyek kuliah UNESA)';

async function tanyaNominatim(jalur, params) {
    const url = `${NOMINATIM}${jalur}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'id', ...params })}`;
    const ctrl = new AbortController();
    const waktu = setTimeout(() => ctrl.abort(), 8000);
    try {
        const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
        if (!r.ok) throw new Error(`Nominatim ${r.status}`);
        return await r.json();
    } finally {
        clearTimeout(waktu);
    }
}

const koorValid = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

// GET /api/lokasi/cari?q=...
async function cariLokasi(req, res) {
    const q = String(req.query.q || '').trim();
    if (q.length < 3) return galat(res, 422, 'Ketik minimal 3 huruf untuk mencari alamat.');
    try {
        const hasil = await tanyaNominatim('/search', { q: q.slice(0, 200), limit: '6', countrycodes: 'id', addressdetails: '0' });
        const data = (Array.isArray(hasil) ? hasil : []).map((h) => ({
            nama: String(h.name || String(h.display_name || '').split(',')[0] || 'Lokasi').slice(0, 120),
            alamat: String(h.display_name || ''),
            lat: Number(h.lat),
            lng: Number(h.lon)
        })).filter((h) => koorValid(h.lat, h.lng));
        res.json({ success: true, data });
    } catch (err) {
        console.error('[AISANCE] cari lokasi -', err.message);
        res.status(502).json({ success: false, pesan: 'Layanan pencarian alamat sedang tidak bisa dihubungi. Klik langsung di peta saja, ya.' });
    }
}

// GET /api/lokasi/reverse?lat=&lng=
async function reverseLokasi(req, res) {
    const lat = Number(req.query.lat), lng = Number(req.query.lng);
    if (!koorValid(lat, lng)) return galat(res, 422, 'Koordinat tidak valid.');
    try {
        const h = await tanyaNominatim('/reverse', { lat: String(lat), lon: String(lng), zoom: '18' });
        if (!h || h.error || !h.display_name) return galat(res, 404, 'Nama alamat untuk titik ini tidak ditemukan.');
        res.json({ success: true, data: { alamat: String(h.display_name), lat, lng } });
    } catch (err) {
        console.error('[AISANCE] reverse lokasi -', err.message);
        res.status(502).json({ success: false, pesan: 'Layanan nama alamat sedang tidak bisa dihubungi.' });
    }
}

// ---------- Buku alamat (login) ----------
const bentuk = (r) => ({
    id: r.id, label: r.label, penerima: r.penerima, hp: r.hp, alamat: r.alamat, catatan: r.catatan || undefined,
    latitude: r.latitude, longitude: r.longitude, utama: r.utama, created_at: r.created_at
});

// GET /api/lokasi/alamat
async function daftarAlamat(req, res) {
    try {
        const { data, error } = await supabase.from('alamat_pengiriman').select('*').eq('user_id', req.user.id)
            .order('utama', { ascending: false }).order('created_at', { ascending: false });
        if (error) throw error;
        res.json({ success: true, data: data.map(bentuk) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil alamat tersimpan.'); }
}

// POST /api/lokasi/alamat  body { label, penerima, hp, alamat, catatan?, latitude?, longitude?, utama? }
async function simpanAlamat(req, res) {
    try {
        const b = req.body || {};
        const g = {};
        const label = String(b.label || '').trim();
        const penerima = String(b.penerima || '').trim();
        const alamat = String(b.alamat || '').trim();
        if (label.length < 1 || label.length > 30) g.label = 'Label 1-30 huruf, mis. Rumah.';
        if (penerima.length < 2) g.penerima = 'Isi nama penerima.';
        if (!hpValid(b.hp)) g.hp = 'Nomor HP belum benar.';
        if (alamat.length < 10) g.alamat = 'Alamat kurang lengkap.';
        if (Object.keys(g).length) return galat(res, 422, 'Ada isian yang belum benar.', g);

        const lat = b.latitude === null || b.latitude === undefined ? null : Number(b.latitude);
        const lng = b.longitude === null || b.longitude === undefined ? null : Number(b.longitude);
        const adaTitik = lat !== null && lng !== null && koorValid(lat, lng);

        const { count, error: eHitung } = await supabase.from('alamat_pengiriman').select('id', { count: 'exact', head: true }).eq('user_id', req.user.id);
        if (eHitung) throw eHitung;
        if ((count || 0) >= 10) return galat(res, 422, 'Maksimal 10 alamat tersimpan. Hapus yang lama dulu.');

        const utama = b.utama === true || (count || 0) === 0;
        if (utama) {
            const { error: eReset } = await supabase.from('alamat_pengiriman').update({ utama: false }).eq('user_id', req.user.id);
            if (eReset) throw eReset;
        }
        const { data, error } = await supabase.from('alamat_pengiriman').insert([{
            user_id: req.user.id, label, penerima: penerima.slice(0, 100), hp: bersihHp(b.hp), alamat: alamat.slice(0, 500),
            catatan: b.catatan ? String(b.catatan).trim().slice(0, 200) : '', // kolom catatan NOT NULL (default '')
            latitude: adaTitik ? lat : null, longitude: adaTitik ? lng : null, utama
        }]).select().single();
        if (error) throw error;
        res.status(201).json({ success: true, pesan: 'Alamat disimpan.', data: bentuk(data) });
    } catch (err) { kirimGalat(res, err, 'Gagal menyimpan alamat.'); }
}

// DELETE /api/lokasi/alamat/:id
async function hapusAlamat(req, res) {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) return galat(res, 404, 'Alamat tidak ditemukan.');
        const { data, error } = await supabase.from('alamat_pengiriman').delete().eq('id', id).eq('user_id', req.user.id).select('id');
        if (error) throw error;
        if (!data || data.length === 0) return galat(res, 404, 'Alamat tidak ditemukan.');
        res.json({ success: true, pesan: 'Alamat dihapus.' });
    } catch (err) { kirimGalat(res, err, 'Gagal menghapus alamat.'); }
}

module.exports = { cariLokasi, reverseLokasi, daftarAlamat, simpanAlamat, hapusAlamat };
