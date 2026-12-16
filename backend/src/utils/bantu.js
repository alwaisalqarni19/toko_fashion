// Fungsi bantu bersama untuk semua controller

const PRODUKSI = process.env.NODE_ENV === 'production';

// Pesan galat dari fungsi SQL (buat_pesanan, dll.) -> kode HTTP + kalimat Indonesia
function terjemahkanGalatSql(pesan) {
    const m = String(pesan || '');
    const [kode, sisa = ''] = m.split(':');
    switch (kode) {
        case 'KERANJANG_KOSONG':    return { status: 422, pesan: 'Keranjang masih kosong.' };
        case 'METODE_TIDAK_VALID':  return { status: 422, pesan: 'Metode pembayaran tidak dikenal.' };
        case 'ONLINE_BUTUH_LOGIN':  return { status: 403, pesan: 'Pembayaran online hanya untuk akun yang sudah masuk.' };
        case 'ITEM_TIDAK_VALID':    return { status: 422, pesan: 'Ada barang di keranjang yang datanya tidak valid.' };
        case 'PRODUK_TIDAK_ADA':    return { status: 422, pesan: 'Ada produk di keranjang yang sudah tidak tersedia.' };
        case 'UKURAN_TIDAK_ADA':    return { status: 422, pesan: `Ukuran tidak tersedia: ${sisa.trim()}.` };
        case 'STOK_KURANG':         return { status: 409, pesan: `Stok tidak cukup: ${sisa.trim()}. Kurangi jumlahnya atau pilih ukuran lain.` };
        case 'BELUM_DIBAYAR':       return { status: 422, pesan: 'Pesanan belum dibayar, tidak bisa dikirim.' };
        case 'STATUS_TIDAK_SAH':    return { status: 422, pesan: 'Perubahan status itu tidak sah.' };
        case 'PESANAN_TIDAK_ADA':   return { status: 404, pesan: 'Pesanan tidak ditemukan.' };
        default: return null;
    }
}

// Satu pintu untuk balasan galat. Detail teknis TIDAK dikirim ke browser saat produksi.
function kirimGalat(res, err, pesanUmum) {
    const dikenal = terjemahkanGalatSql(err && err.message);
    if (dikenal) return res.status(dikenal.status).json({ success: false, pesan: dikenal.pesan });
    console.error('[AISANCE]', pesanUmum, '-', err && err.message ? err.message : err);
    const badan = { success: false, pesan: pesanUmum };
    if (!PRODUKSI && err && err.message) badan.error = err.message;
    return res.status(500).json(badan);
}

function galat(res, status, pesan, rinci) {
    const badan = { success: false, pesan };
    if (rinci) badan.galat = rinci;
    return res.status(status).json(badan);
}

const bersihHp = (hp) => String(hp || '').replace(/[\s\-+()]/g, '');
const hpValid = (hp) => /^\d{9,15}$/.test(bersihHp(hp));

module.exports = { kirimGalat, galat, terjemahkanGalatSql, bersihHp, hpValid };
