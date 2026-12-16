const supabase = require('../config/supabase');
const { kirimGalat, galat } = require('../utils/bantu');

const MIN_ULASAN_TERTINGGI = 2;
const BATAS_KOMENTAR = 600;

const bentukUlasan = (r) => ({
    id: String(r.id),
    produkId: r.produk_id,
    pesananId: r.pesanan ? r.pesanan.nomor : '',
    userId: String(r.user_id),
    namaPengguna: r.user ? r.user.nama : 'Pembeli',
    bintang: r.bintang,
    komentar: r.komentar,
    tanggal: r.created_at
});
const SELECT_ULASAN = '*, user:users(nama), pesanan:pesanan(nomor)';

function periksa(bintang, komentar) {
    const b = Number(bintang);
    if (!Number.isInteger(b) || b < 1 || b > 5) return { galat: 'Pilih bintang 1 sampai 5.' };
    const k = String(komentar || '').trim();
    if (k.length > BATAS_KOMENTAR) return { galat: `Komentar maksimal ${BATAS_KOMENTAR} karakter.` };
    return { bintang: b, komentar: k };
}

const ringkasanKosong = { rata: 0, jumlah: 0, sebaran: [0, 0, 0, 0, 0] };
const bentukRingkasan = (r) => r
    ? { rata: Number(r.rata), jumlah: r.jumlah, sebaran: [r.b1, r.b2, r.b3, r.b4, r.b5] }
    : ringkasanKosong;

// GET /api/produk/:id/ulasan (publik) -> daftar terbaru dulu + ringkasan
async function ulasanProduk(req, res) {
    try {
        const id = req.params.id;
        const [daftar, ring] = await Promise.all([
            supabase.from('ulasan').select(SELECT_ULASAN).eq('produk_id', id).order('created_at', { ascending: false }),
            supabase.from('ringkasan_rating').select('*').eq('produk_id', id).maybeSingle()
        ]);
        if (daftar.error) throw daftar.error;
        if (ring.error) throw ring.error;
        res.json({ success: true, data: daftar.data.map(bentukUlasan), ringkasan: bentukRingkasan(ring.data) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil ulasan.'); }
}

// Cari pesanan SELESAI milik user yang memuat produk dan belum diulas
async function cariPesananBolehUlas(userId, produkId) {
    const { data: pesanan, error } = await supabase
        .from('pesanan')
        .select('id, nomor, status, items:pesanan_item!inner(produk_id)')
        .eq('user_id', userId).eq('items.produk_id', produkId)
        .order('created_at', { ascending: true });
    if (error) throw error;
    if (!pesanan.length) return { boleh: false, alasan: 'Ulasan hanya bisa ditulis setelah kamu membeli produk ini.' };
    const selesai = pesanan.filter((p) => p.status === 'selesai');
    if (!selesai.length) return { boleh: false, alasan: 'Pesananmu belum selesai. Ulasan bisa ditulis setelah barang diterima.' };
    const { data: sudah, error: e2 } = await supabase.from('ulasan').select('pesanan_id').eq('user_id', userId).eq('produk_id', produkId);
    if (e2) throw e2;
    const dipakai = new Set(sudah.map((u) => u.pesanan_id));
    const belum = selesai.find((p) => !dipakai.has(p.id));
    if (!belum) return { boleh: false, alasan: 'Kamu sudah mengulas produk ini. Ulasanmu bisa diubah di bawah.' };
    return { boleh: true, pesananId: belum.nomor, _id: belum.id };
}

// GET /api/produk/:id/boleh-ulas (login)
async function bolehMengulas(req, res) {
    try {
        const h = await cariPesananBolehUlas(req.user.id, req.params.id);
        res.json({ success: true, boleh: h.boleh, pesananId: h.pesananId, alasan: h.alasan });
    } catch (err) { kirimGalat(res, err, 'Gagal memeriksa izin ulasan.'); }
}

// POST /api/produk/:id/ulasan (login) body { bintang, komentar }
async function kirimUlasan(req, res) {
    try {
        const v = periksa(req.body.bintang, req.body.komentar);
        if (v.galat) return galat(res, 422, v.galat);
        const h = await cariPesananBolehUlas(req.user.id, req.params.id);
        if (!h.boleh) return galat(res, 403, h.alasan);
        const { data, error } = await supabase.from('ulasan')
            .insert([{ produk_id: req.params.id, user_id: req.user.id, pesanan_id: h._id, bintang: v.bintang, komentar: v.komentar }])
            .select(SELECT_ULASAN).single();
        if (error) {
            if (error.code === '23505') return galat(res, 409, 'Kamu sudah mengulas produk ini untuk pesanan itu.');
            throw error;
        }
        res.status(201).json({ success: true, data: bentukUlasan(data) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengirim ulasan.'); }
}

// PUT /api/ulasan/:id (login, hanya pemilik)
async function ubahUlasan(req, res) {
    try {
        const v = periksa(req.body.bintang, req.body.komentar);
        if (v.galat) return galat(res, 422, v.galat);
        const { data, error } = await supabase.from('ulasan')
            .update({ bintang: v.bintang, komentar: v.komentar, updated_at: new Date().toISOString() })
            .eq('id', req.params.id).eq('user_id', req.user.id)
            .select(SELECT_ULASAN).maybeSingle();
        if (error) throw error;
        if (!data) return galat(res, 404, 'Ulasan tidak ditemukan, atau bukan ulasanmu.');
        res.json({ success: true, data: bentukUlasan(data) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengubah ulasan.'); }
}

// DELETE /api/ulasan/:id (login; pemilik atau admin)
async function hapusUlasan(req, res) {
    try {
        let q = supabase.from('ulasan').delete().eq('id', req.params.id);
        if (req.user.role !== 'admin') q = q.eq('user_id', req.user.id);
        const { data, error } = await q.select('id');
        if (error) throw error;
        if (!data.length) return galat(res, 404, 'Ulasan tidak ditemukan, atau bukan ulasanmu.');
        res.json({ success: true, pesan: 'Ulasan dihapus.' });
    } catch (err) { kirimGalat(res, err, 'Gagal menghapus ulasan.'); }
}

// GET /api/ulasan/ringkasan (publik) -> { [produkId]: { rata, jumlah } } untuk bintang di kartu
async function ringkasanSemua(req, res) {
    try {
        const { data, error } = await supabase.from('ringkasan_rating').select('produk_id, rata, jumlah');
        if (error) throw error;
        const peta = {};
        data.forEach((r) => { peta[r.produk_id] = { rata: Number(r.rata), jumlah: r.jumlah }; });
        res.json({ success: true, data: peta });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil ringkasan rating.'); }
}

// GET /api/ulasan/tertinggi?batas=6 (publik) — min 2 ulasan; rata ↓, jumlah ↓, terbaru ↓
async function ratingTertinggi(req, res) {
    try {
        const batas = Math.min(Math.max(Number(req.query.batas) || 6, 1), 20);
        // View tidak punya relasi FK, jadi produk diambil lewat query kedua
        const { data: ring, error } = await supabase.from('ringkasan_rating')
            .select('produk_id, rata, jumlah, terakhir')
            .gte('jumlah', MIN_ULASAN_TERTINGGI)
            .order('rata', { ascending: false }).order('jumlah', { ascending: false }).order('terakhir', { ascending: false })
            .limit(batas * 3); // cadangan: produk nonaktif disaring di bawah
        if (error) throw error;
        if (!ring.length) return res.json({ success: true, data: [] });
        const { data: produk, error: e2 } = await supabase.from('produk')
            .select('*, ukuran:produk_ukuran(ukuran, stok)').in('id', ring.map((r) => r.produk_id)).eq('aktif', true);
        if (e2) throw e2;
        const peta = new Map(produk.map((p) => [p.id, p]));
        const hasil = ring.filter((r) => peta.has(r.produk_id)).slice(0, batas)
            .map((r) => ({ produk: peta.get(r.produk_id), rata: Number(r.rata), jumlah: r.jumlah }));
        res.json({ success: true, data: hasil });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil rating tertinggi.'); }
}

// GET /api/admin/ulasan (admin)
async function semuaUlasan(req, res) {
    try {
        const { data, error } = await supabase.from('ulasan').select(SELECT_ULASAN).order('created_at', { ascending: false });
        if (error) throw error;
        res.json({ success: true, total: data.length, data: data.map(bentukUlasan) });
    } catch (err) { kirimGalat(res, err, 'Gagal mengambil ulasan.'); }
}

module.exports = { ulasanProduk, bolehMengulas, kirimUlasan, ubahUlasan, hapusUlasan, ringkasanSemua, ratingTertinggi, semuaUlasan };
