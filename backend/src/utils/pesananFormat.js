const supabase = require('../config/supabase');

// Potongan select yang dipakai di mana-mana supaya bentuk balasan sama.
// - Kolom ditulis satu per satu (bukan *): tabel pesanan di database punya kolom lama "riwayat" (jsonb)
//   yang namanya bentrok dengan embed riwayat:pesanan_riwayat(...).
// - pesanan_item di database memakai kolom "harga" (harga satuan saat dibeli) dan "gambar" (salinan foto).
const SELECT_PESANAN =
    'id, nomor, user_id, nama, alamat, hp, metode, status, total, created_at, status_bayar, snap_token, batas_bayar, dibayar_at, midtrans_order_id, lat, lng, ' +
    'user:users(email, nama), items:pesanan_item(produk_id, nama, harga, gambar, ukuran, jumlah, produk:produk(gambar)), ' +
    'riwayat:pesanan_riwayat(status, waktu)';

// Baris database -> bentuk yang dipakai front end (PesananAdmin)
function bentukPesanan(r) {
    const riwayat = (r.riwayat || []).slice().sort((a, b) => new Date(a.waktu) - new Date(b.waktu));
    return {
        nomor: r.nomor,
        email: r.user ? r.user.email : null,
        nama: r.nama,
        alamat: r.alamat,
        hp: r.hp,
        metode: r.metode,
        status: r.status,
        total: Number(r.total),
        tanggal: r.created_at,
        status_bayar: r.status_bayar,
        batas_bayar: r.batas_bayar || undefined,
        dibayar_at: r.dibayar_at || undefined,
        // Pesanan lunas masih bisa dibatalkan pembeli sampai batas ini (15 menit setelah bayar)
        batas_batal: r.status === 'diproses' && r.status_bayar === 'lunas' && r.dibayar_at
            ? new Date(new Date(r.dibayar_at).getTime() + 15 * 60 * 1000).toISOString() : undefined,
        lat: r.lat ?? undefined,
        lng: r.lng ?? undefined,
        items: (r.items || []).map((i) => ({
            id: i.produk_id,
            nama: i.nama,
            harga: Number(i.harga),
            ukuran: i.ukuran,
            jumlah: i.jumlah,
            gambar: i.gambar || (i.produk && i.produk.gambar) || ''
        })),
        riwayat: riwayat.map((x) => ({ status: x.status, waktu: x.waktu }))
    };
}

async function cariPesananByNomor(nomor) {
    const { data, error } = await supabase.from('pesanan').select(SELECT_PESANAN).eq('nomor', nomor).maybeSingle();
    if (error) throw error;
    return data;
}

module.exports = { SELECT_PESANAN, bentukPesanan, cariPesananByNomor };
