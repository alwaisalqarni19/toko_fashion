const supabase = require('../config/supabase');
const crypto = require('crypto');
const { kirimGalat, galat } = require('../utils/bantu');
const { SELECT_PESANAN, bentukPesanan } = require('../utils/pesananFormat');

// GET /api/admin/pesanan — semua pesanan (terbaru dulu). Dasbor di front end dihitung dari daftar ini.
async function semuaPesanan(req, res) {
    try {
        const { data, error } = await supabase.from('pesanan').select(SELECT_PESANAN)
            .order('created_at', { ascending: false }).limit(5000);
        if (error) throw error;
        res.json({ success: true, total: data.length, data: data.map(bentukPesanan) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil pesanan.'); }
}

// PUT /api/admin/pesanan/:nomor/status  body { status }
// diproses -> dikirim -> selesai ; "batal" dari diproses/dikirim (stok dikembalikan).
async function ubahStatusPesanan(req, res) {
    try {
        const status = req.body && req.body.status;
        const nomor = req.params.nomor;
        if (!['dikirim', 'selesai', 'batal'].includes(status)) {
            return galat(res, 422, 'Status tidak sah.', { status: 'Perubahan status tidak sah.' });
        }
        if (status === 'batal') {
            const { data, error } = await supabase.rpc('batalkan_pesanan', { p_nomor: nomor });
            if (error) throw error;
            if (!data) return galat(res, 422, 'Pesanan ini sudah tidak bisa dibatalkan.', { status: 'Perubahan status tidak sah.' });
        } else {
            const { error } = await supabase.rpc('majukan_status_pesanan', { p_nomor: nomor, p_status: status });
            if (error) throw error;
        }
        const { data: p, error: e2 } = await supabase.from('pesanan').select(SELECT_PESANAN).eq('nomor', nomor).single();
        if (e2) throw e2;
        res.json({ success: true, data: bentukPesanan(p) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengubah status pesanan.'); }
}

// GET /api/admin/pelanggan — akun pembeli + jumlah pesanan & total belanja (tanpa pesanan batal).
// Kata sandi / hash TIDAK ikut dikirim.
async function daftarPelanggan(req, res) {
    try {
        const [u, p] = await Promise.all([
            supabase.from('users').select('id, nama, email, created_at').eq('role', 'pembeli').order('created_at', { ascending: false }),
            supabase.from('pesanan').select('user_id, total, status, created_at')
        ]);
        if (u.error) throw u.error;
        if (p.error) throw p.error;
        const data = u.data.map((x) => {
            const milik = p.data.filter((o) => o.user_id === x.id);
            const sah = milik.filter((o) => o.status !== 'batal');
            const terakhir = milik.map((o) => o.created_at).sort().pop() || null;
            return {
                nama: x.nama, email: x.email, dibuat: x.created_at,
                jumlahPesanan: milik.length,
                totalBelanja: sah.reduce((n, o) => n + Number(o.total), 0),
                pesananTerakhir: terakhir
            };
        });
        const tamu = p.data.filter((o) => o.user_id === null);
        res.json({
            success: true, data,
            tamu: { jumlahPesanan: tamu.length, totalBelanja: tamu.filter((o) => o.status !== 'batal').reduce((n, o) => n + Number(o.total), 0) }
        });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil pelanggan.'); }
}

// GET /api/admin/notifikasi — titik di ikon lonceng
async function notifikasi(req, res) {
    try {
        const [a, b] = await Promise.all([
            supabase.from('pesanan').select('id', { count: 'exact', head: true }).eq('status', 'diproses'),
            supabase.from('pesan_kontak').select('id', { count: 'exact', head: true }).eq('dibaca', false)
        ]);
        if (a.error) throw a.error;
        if (b.error) throw b.error;
        res.json({ success: true, pesananBaru: a.count || 0, pesanBelumDibaca: b.count || 0 });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil notifikasi.'); }
}

// ---------- Look (lookbook Hero & Intro Pria) ----------
async function ambilLookDb() {
    const { data, error } = await supabase.from('look').select('jenis, urutan, nama, foto, isi:look_produk(produk_id, urutan)').order('urutan');
    if (error) throw error;
    return data.map((l) => ({
        jenis: l.jenis, urutan: l.urutan, nama: l.nama, foto: l.foto,
        produk: (l.isi || []).sort((a, b) => a.urutan - b.urutan).map((x) => x.produk_id)
    }));
}

// GET /api/look (publik)
async function lookPublik(req, res) {
    try { res.json({ success: true, data: await ambilLookDb() }); }
    catch (err) { kirimGalat(res, err, 'Gagal mengambil look.'); }
}

// PUT /api/admin/look/:jenis/:urutan  body { produk:[id,...], nama?, foto? }
async function ubahLook(req, res) {
    try {
        const { jenis } = req.params; const urutan = Number(req.params.urutan);
        const produk = req.body && req.body.produk;
        if (!['hero', 'pria'].includes(jenis) || !Number.isInteger(urutan) || urutan < 1) return galat(res, 422, 'Jenis atau urutan look tidak valid.');
        if (!Array.isArray(produk) || produk.length < 1 || produk.length > 6 || new Set(produk).size !== produk.length) {
            return galat(res, 422, 'Pilih 1 sampai 6 produk yang berbeda untuk look ini.');
        }
        let { data: look, error } = await supabase.from('look').select('id').eq('jenis', jenis).eq('urutan', urutan).maybeSingle();
        if (error) throw error;
        if (!look) {
            const { nama, foto } = req.body;
            if (!nama || !foto) return galat(res, 422, 'Look ini belum ada; kirim juga nama dan foto.');
            const baru = await supabase.from('look').insert([{ jenis, urutan, nama, foto }]).select('id').single();
            if (baru.error) throw baru.error;
            look = baru.data;
        }
        const del = await supabase.from('look_produk').delete().eq('look_id', look.id);
        if (del.error) throw del.error;
        const ins = await supabase.from('look_produk').insert(produk.map((id, i) => ({ look_id: look.id, produk_id: String(id), urutan: i + 1 })));
        if (ins.error) {
            if (ins.error.code === '23503') return galat(res, 422, 'Ada produk yang tidak ditemukan.');
            throw ins.error;
        }
        const semua = await ambilLookDb();
        res.json({ success: true, data: semua.find((l) => l.jenis === jenis && l.urutan === urutan) });
    } catch (err) { kirimGalat(res, err, 'Gagal menyimpan look.'); }
}

// ---------- Pengaturan ----------
async function bacaPengaturan() {
    // Tabel pengaturan = satu baris (id = 1): kolom ambang_stok dan lokasi_toko (jsonb)
    const { data, error } = await supabase.from('pengaturan').select('ambang_stok, lokasi_toko').eq('id', 1).maybeSingle();
    if (error) throw error;
    return { ambangStok: Number(data?.ambang_stok ?? 5), lokasiToko: data?.lokasi_toko || null };
}

// GET /api/pengaturan (publik): lokasi toko untuk peta Kontak. Ambang stok tidak dibocorkan.
async function pengaturanPublik(req, res) {
    try { const p = await bacaPengaturan(); res.json({ success: true, data: { lokasiToko: p.lokasiToko } }); }
    catch (err) { kirimGalat(res, err, 'Gagal mengambil pengaturan.'); }
}
// GET /api/admin/pengaturan
async function pengaturanAdmin(req, res) {
    try { res.json({ success: true, data: await bacaPengaturan() }); }
    catch (err) { kirimGalat(res, err, 'Gagal mengambil pengaturan.'); }
}
// PUT /api/admin/pengaturan  body { ambangStok?, lokasiToko?{nama,alamat,lat,lng} }
async function simpanPengaturan(req, res) {
    try {
        const b = req.body || {}; const g = {}; const ubah = {};
        if (b.ambangStok !== undefined) {
            const n = Number(b.ambangStok);
            if (!Number.isInteger(n) || n < 1 || n > 50) g.ambangStok = 'Ambang stok antara 1 dan 50.';
            else ubah.ambang_stok = n;
        }
        if (b.lokasiToko !== undefined) {
            const l = b.lokasiToko || {}; const lat = Number(l.lat), lng = Number(l.lng);
            if (!l.alamat || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) g.lokasiToko = 'Alamat dan titik peta (lat, lng) harus benar.';
            else ubah.lokasi_toko = { nama: String(l.nama || 'AISANCE').slice(0, 80), alamat: String(l.alamat).slice(0, 300), lat, lng };
        }
        if (Object.keys(g).length) return galat(res, 422, 'Ada isian yang belum benar.', g);
        if (Object.keys(ubah).length) {
            const { error } = await supabase.from('pengaturan').upsert({ id: 1, ...ubah, updated_at: new Date().toISOString() }, { onConflict: 'id' });
            if (error) throw error;
        }
        res.json({ success: true, data: await bacaPengaturan() });
    } catch (err) { kirimGalat(res, err, 'Gagal menyimpan pengaturan.'); }
}

// ---------- Unggah gambar produk (Supabase Storage, bucket publik "produk") ----------
const MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
// POST /api/admin/unggah-gambar  body { data: "data:image/webp;base64,...." }
async function unggahGambar(req, res) {
    try {
        const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String((req.body && req.body.data) || ''));
        if (!m) return galat(res, 422, 'Pilih foto PNG, JPG, atau WebP.');
        const buf = Buffer.from(m[2], 'base64');
        if (buf.length > 3 * 1024 * 1024) return galat(res, 422, 'Ukuran foto maksimal 3 MB.');
        const path = `produk/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${MIME[m[1]]}`;
        const bucket = process.env.SUPABASE_BUCKET || 'produk';
        const { error } = await supabase.storage.from(bucket).upload(path, buf, { contentType: m[1], upsert: false });
        if (error) throw error;
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        res.status(201).json({ success: true, path, gambar: data.publicUrl });
    } catch (err) { kirimGalat(res, err, 'Gagal mengunggah foto.'); }
}

module.exports = { semuaPesanan, ubahStatusPesanan, daftarPelanggan, notifikasi, lookPublik, ubahLook, pengaturanPublik, pengaturanAdmin, simpanPengaturan, unggahGambar };
