const supabase = require('../config/supabase');
const { kirimGalat, galat, hpValid, bersihHp } = require('../utils/bantu');
const { SELECT_PESANAN, bentukPesanan, cariPesananByNomor } = require('../utils/pesananFormat');

// POST /api/pesanan  (login OPSIONAL; "Pembayaran online" wajib login)
// Body: { nama, alamat, hp, metode, items:[{id, ukuran, jumlah}], lat?, lng? }
// Total & stok dihitung di database (fungsi buat_pesanan), BUKAN dari angka kiriman browser.
async function buatPesanan(req, res) {
    try {
        const b = req.body || {};
        const galatIsian = {};
        if (!b.nama || String(b.nama).trim().length < 2) galatIsian.nama = 'Isi namamu, minimal 2 huruf.';
        if (!b.alamat || String(b.alamat).trim().length < 5) galatIsian.alamat = 'Alamat belum lengkap.';
        if (!hpValid(b.hp)) galatIsian.hp = 'Nomor HP belum benar, contoh: 0812 3456 7890.';
        if (!Array.isArray(b.items) || b.items.length === 0) galatIsian.items = 'Keranjang masih kosong.';
        if (Object.keys(galatIsian).length) return galat(res, 422, 'Ada isian yang belum benar.', galatIsian);

        const lat = Number(b.lat), lng = Number(b.lng);
        const adaTitik = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

        // Hanya id, ukuran, jumlah yang dipercaya dari browser
        const items = b.items.map((i) => ({ id: String(i.id), ukuran: String(i.ukuran), jumlah: Number(i.jumlah) }));

        // "E-wallet" juga dibayar lewat Midtrans. Database hanya mengenal satu jenis pembayaran online, jadi pesanan
        // dibuat sebagai "Pembayaran online" lalu labelnya dikembalikan menjadi "E-wallet" (agar tampil benar di mana-mana).
        const ewallet = String(b.metode) === 'E-wallet';
        if (ewallet && !req.user) return galat(res, 403, 'Pembayaran e-wallet hanya untuk akun yang sudah masuk.');

        const { data, error } = await supabase.rpc('buat_pesanan', {
            p_user_id: req.user ? req.user.id : null,
            p_nama: String(b.nama).trim().slice(0, 100),
            p_alamat: String(b.alamat).trim().slice(0, 500),
            p_hp: bersihHp(b.hp),
            p_metode: ewallet ? 'Pembayaran online' : String(b.metode),
            p_items: items,
            p_lat: adaTitik ? lat : null,
            p_lng: adaTitik ? lng : null
        });
        if (error) throw error;

        const baris = Array.isArray(data) ? data[0] : data;
        if (ewallet) {
            const u = await supabase.from('pesanan').update({ metode: 'E-wallet' }).eq('nomor', baris.nomor);
            if (u.error) throw u.error;
        }
        const lengkap = await cariPesananByNomor(baris.nomor);
        res.status(201).json({ success: true, pesan: 'Pesanan dibuat.', data: bentukPesanan(lengkap) });
    } catch (err) {
        kirimGalat(res, err, 'Gagal membuat pesanan.');
    }
}

// GET /api/pesanan/saya  (login) — pesanan milik akun ini, terbaru dulu
async function pesananSaya(req, res) {
    try {
        const { data, error } = await supabase
            .from('pesanan').select(SELECT_PESANAN)
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false });
        if (error) throw error;
        res.json({ success: true, total: data.length, data: data.map(bentukPesanan) });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengambil pesanan.');
    }
}

// GET /api/pesanan/:nomor  (login) — hanya pemilik atau admin
async function detailPesanan(req, res) {
    try {
        const p = await cariPesananByNomor(req.params.nomor);
        if (!p) return galat(res, 404, 'Pesanan tidak ditemukan.');
        if (req.user.role !== 'admin' && p.user_id !== req.user.id) {
            return galat(res, 404, 'Pesanan tidak ditemukan.'); // 404 supaya nomor orang lain tidak bisa ditebak
        }
        res.json({ success: true, data: bentukPesanan(p) });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengambil pesanan.');
    }
}

module.exports = { buatPesanan, pesananSaya, detailPesanan };
