const supabase = require('../config/supabase');
const { kirimGalat, galat } = require('../utils/bantu');

const TOPIK = ['Pesanan', 'Ukuran & stok', 'Kerja sama', 'Lainnya'];
const bentukPesanKontak = (r) => ({
    id: String(r.id), nama: r.nama, email: r.email, topik: r.topik, pesan: r.pesan,
    tanggal: r.created_at, dibaca: r.dibaca
});

// ---------- Kontak ----------
// POST /api/kontak (publik) — form Kontak
async function kirimPesanKontak(req, res) {
    try {
        const b = req.body || {};
        const g = {};
        if (!b.nama || String(b.nama).trim().length < 2) g.nama = 'Isi namamu, minimal 2 huruf.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(b.email || '').trim())) g.email = 'Email belum benar, contoh: nama@email.com.';
        if (!TOPIK.includes(b.topik)) g.topik = 'Pilih topiknya dulu.';
        if (!b.pesan || String(b.pesan).trim().length < 10) g.pesan = 'Pesannya minimal 10 huruf, ya.';
        if (Object.keys(g).length) return galat(res, 422, 'Ada isian yang belum benar.', g);

        const { error } = await supabase.from('pesan_kontak').insert([{
            nama: String(b.nama).trim().slice(0, 100), email: String(b.email).trim().toLowerCase().slice(0, 200),
            topik: b.topik, pesan: String(b.pesan).trim().slice(0, 2000)
        }]);
        if (error) throw error;
        res.status(201).json({ success: true, pesan: 'Pesanmu sudah terkirim. Terima kasih!' });
    } catch (err) { kirimGalat(res, err, 'Gagal mengirim pesan.'); }
}

// GET /api/admin/pesan-kontak
async function daftarPesanKontak(req, res) {
    try {
        const { data, error } = await supabase.from('pesan_kontak').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        res.json({ success: true, data: data.map(bentukPesanKontak) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil pesan kontak.'); }
}

// PUT /api/admin/pesan-kontak/:id  body { dibaca: true|false }
async function tandaiPesanKontak(req, res) {
    try {
        const dibaca = req.body && req.body.dibaca === false ? false : true;
        const { data, error } = await supabase.from('pesan_kontak').update({ dibaca }).eq('id', req.params.id).select().maybeSingle();
        if (error) throw error;
        if (!data) return galat(res, 404, 'Pesan tidak ditemukan.');
        res.json({ success: true, data: bentukPesanKontak(data) });
    } catch (err) { kirimGalat(res, err, 'Gagal memperbarui pesan.'); }
}

// DELETE /api/admin/pesan-kontak/:id
async function hapusPesanKontak(req, res) {
    try {
        const { error } = await supabase.from('pesan_kontak').delete().eq('id', req.params.id);
        if (error) throw error;
        res.json({ success: true, pesan: 'Pesan dihapus.' });
    } catch (err) { kirimGalat(res, err, 'Gagal menghapus pesan.'); }
}

// ---------- Favorit (login) ----------
async function idFavorit(userId) {
    const { data, error } = await supabase.from('favorit').select('produk_id').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    return data.map((r) => r.produk_id);
}

// GET /api/favorit
async function ambilFavorit(req, res) {
    try { res.json({ success: true, data: await idFavorit(req.user.id) }); }
    catch (err) { kirimGalat(res, err, 'Gagal mengambil favorit.'); }
}

// POST /api/favorit/:produkId (tambah)  |  DELETE /api/favorit/:produkId (buang)
async function tambahFavorit(req, res) {
    try {
        const { error } = await supabase.from('favorit').upsert([{ user_id: req.user.id, produk_id: req.params.produkId }], { onConflict: 'user_id,produk_id', ignoreDuplicates: true });
        if (error) {
            if (error.code === '23503') return galat(res, 404, 'Produk tidak ditemukan.');
            throw error;
        }
        res.status(201).json({ success: true, data: await idFavorit(req.user.id) });
    } catch (err) { kirimGalat(res, err, 'Gagal menambah favorit.'); }
}
async function buangFavorit(req, res) {
    try {
        const { error } = await supabase.from('favorit').delete().eq('user_id', req.user.id).eq('produk_id', req.params.produkId);
        if (error) throw error;
        res.json({ success: true, data: await idFavorit(req.user.id) });
    } catch (err) { kirimGalat(res, err, 'Gagal membuang favorit.'); }
}

// POST /api/favorit/sinkron body { ids:[...] } — gabungkan favorit tamu (di browser) ke akun setelah masuk
async function sinkronFavorit(req, res) {
    try {
        const ids = Array.isArray(req.body && req.body.ids) ? [...new Set(req.body.ids.map(String))].slice(0, 200) : [];
        if (ids.length) {
            const { data: ada } = await supabase.from('produk').select('id').in('id', ids);
            const sah = (ada || []).map((p) => ({ user_id: req.user.id, produk_id: p.id }));
            if (sah.length) {
                const { error } = await supabase.from('favorit').upsert(sah, { onConflict: 'user_id,produk_id', ignoreDuplicates: true });
                if (error) throw error;
            }
        }
        res.json({ success: true, data: await idFavorit(req.user.id) });
    } catch (err) { kirimGalat(res, err, 'Gagal menyinkronkan favorit.'); }
}

module.exports = { kirimPesanKontak, daftarPesanKontak, tandaiPesanKontak, hapusPesanKontak, ambilFavorit, tambahFavorit, buangFavorit, sinkronFavorit };
