const crypto = require('crypto');
const midtransClient = require('midtrans-client');
const supabase = require('../config/supabase');
const { kirimGalat, galat } = require('../utils/bantu');
const { cariPesananByNomor, bentukPesanan } = require('../utils/pesananFormat');

const SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || '';
const CLIENT_KEY = process.env.MIDTRANS_CLIENT_KEY || '';
const PRODUKSI_MIDTRANS = process.env.MIDTRANS_IS_PRODUCTION === 'true';

// Server Key HANYA dipakai di sini (backend). Jangan pernah dikirim ke browser.
const SNAP_URL = PRODUKSI_MIDTRANS ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js';
const snap = new midtransClient.Snap({ isProduction: PRODUKSI_MIDTRANS, serverKey: SERVER_KEY, clientKey: CLIENT_KEY });

const BATAS_BATAL_SETELAH_BAYAR_MENIT = 15;

// order_id yang dikenal Midtrans: nomor pesanan, atau "NOMOR-Uxxxxx" setelah pembeli memilih metode bayar lain
const idMidtrans = (p) => p.midtrans_order_id || p.nomor;
const nomorDariIdMidtrans = (orderId) => String(orderId || '').replace(/-U\d+$/, '');

// Metode yang dibayar lewat Midtrans. "E-wallet" = dompet digital saja; "Pembayaran online" = bank (virtual account) dan kartu.
const adalahOnline = (metode) => metode === 'Pembayaran online' || metode === 'E-wallet';
function saluranBayar(metode) {
    return metode === 'E-wallet'
        ? ['gopay', 'shopeepay']
        : ['credit_card', 'bca_va', 'bni_va', 'bri_va', 'permata_va', 'other_va'];
}

// Status Midtrans -> status_bayar kita
function petakanStatus(trx) {
    const s = trx.transaction_status;
    if (s === 'settlement') return 'lunas';
    if (s === 'capture') return trx.fraud_status === 'challenge' ? 'menunggu' : 'lunas';
    if (s === 'pending') return 'menunggu';
    if (s === 'expire') return 'kedaluwarsa';
    if (s === 'deny' || s === 'cancel' || s === 'failure') return 'gagal';
    return 'menunggu';
}

// Terapkan status ke pesanan. Aman dipanggil berulang (idempoten) dan tidak menurunkan "lunas".
async function terapkanStatusBayar(pesanan, statusBaru) {
    const lama = pesanan.status_bayar;
    if (lama === statusBaru) return lama;
    if (lama === 'lunas' || lama === 'manual') return lama;             // sudah final
    if (lama === 'gagal' || lama === 'kedaluwarsa') {                      // sudah dibatalkan
        if (statusBaru !== 'lunas') return lama;
    }
    if (statusBaru === 'gagal' || statusBaru === 'kedaluwarsa') {
        const { error } = await supabase.rpc('batalkan_pesanan', { p_nomor: pesanan.nomor, p_status_bayar: statusBaru });
        if (error) throw error;                                            // stok kembali di dalam fungsi
        return statusBaru;
    }
    const sekarang = new Date().toISOString();
    const ubah = { status_bayar: statusBaru, updated_at: sekarang };
    if (statusBaru === 'lunas') ubah.dibayar_at = sekarang;               // dipakai untuk batas batal 15 menit
    const { error } = await supabase.from('pesanan').update(ubah).eq('id', pesanan.id);
    if (error) throw error;
    return statusBaru;
}

// Cek batas 24 jam; kalau lewat dan masih menunggu -> kedaluwarsa + batal + stok kembali
async function periksaKedaluwarsa(pesanan) {
    if (pesanan.status_bayar === 'menunggu' && pesanan.batas_bayar && Date.now() > new Date(pesanan.batas_bayar).getTime()) {
        return terapkanStatusBayar(pesanan, 'kedaluwarsa');
    }
    return pesanan.status_bayar;
}

// POST /api/pembayaran  (login) — body { nomor } -> { snapToken }
async function buatPembayaran(req, res) {
    try {
        if (!SERVER_KEY) return galat(res, 503, 'Pembayaran online belum dikonfigurasi di server.');
        const nomor = req.body && req.body.nomor;
        const p = nomor ? await cariPesananByNomor(nomor) : null;
        if (!p || p.user_id !== req.user.id) return galat(res, 404, 'Pesanan tidak ditemukan.');
        if (!adalahOnline(p.metode)) return galat(res, 422, 'Pesanan ini tidak memakai pembayaran online.');

        const statusSekarang = await periksaKedaluwarsa(p);
        if (statusSekarang !== 'menunggu' || p.status === 'batal') {
            return galat(res, 409, 'Pesanan ini tidak bisa dibayar lagi (sudah ' + statusSekarang + ').');
        }
        if (p.snap_token) return res.json({ success: true, snapToken: p.snap_token, clientKey: CLIENT_KEY, snapUrl: SNAP_URL });

        const itemDetails = p.items.map((i) => ({
            id: String(i.produk_id || 'item').slice(0, 50),
            price: Number(i.harga),
            quantity: i.jumlah,
            name: `${i.nama} (${i.ukuran})`.slice(0, 50)
        }));
        const transaksi = await snap.createTransaction({
            transaction_details: { order_id: p.nomor, gross_amount: Number(p.total) },
            item_details: itemDetails,
            customer_details: { first_name: p.nama.slice(0, 50), email: p.user ? p.user.email : undefined, phone: p.hp },
            enabled_payments: saluranBayar(p.metode),
            expiry: { unit: 'hours', duration: 3 }
        });

        const { error } = await supabase.from('pesanan').update({ snap_token: transaksi.token }).eq('id', p.id);
        if (error) throw error;
        res.json({ success: true, snapToken: transaksi.token, clientKey: CLIENT_KEY, snapUrl: SNAP_URL });
    } catch (err) {
        kirimGalat(res, err, 'Gagal membuat pembayaran.');
    }
}

// GET /api/pembayaran/:nomor  (login: pemilik/admin) — status terbaru.
// Front end TIDAK percaya callback Snap; ia selalu membaca status dari sini.
async function statusPembayaran(req, res) {
    try {
        const p = await cariPesananByNomor(req.params.nomor);
        if (!p || (req.user.role !== 'admin' && p.user_id !== req.user.id)) return galat(res, 404, 'Pesanan tidak ditemukan.');

        let status = await periksaKedaluwarsa(p);
        // Cadangan bila webhook belum sampai (mis. saat uji di localhost): tanya Midtrans langsung
        if (status === 'menunggu' && p.snap_token && SERVER_KEY) {
            try {
                const trx = await snap.transaction.status(idMidtrans(p));
                status = await terapkanStatusBayar(p, petakanStatus(trx));
            } catch (e) { /* transaksi belum dibuka di Midtrans: abaikan */ }
        }
        const terbaru = await cariPesananByNomor(p.nomor);
        res.json({ success: true, status_bayar: status, status: terbaru.status });
    } catch (err) {
        kirimGalat(res, err, 'Gagal membaca status pembayaran.');
    }
}

// POST /api/pembayaran/notifikasi  (PUBLIK, dipanggil server Midtrans)
// Keamanan: signature_key = SHA512(order_id + status_code + gross_amount + ServerKey) wajib cocok.
async function notifikasiMidtrans(req, res) {
    try {
        const n = req.body || {};
        if (!SERVER_KEY || !n.order_id || !n.signature_key) return galat(res, 400, 'Notifikasi tidak valid.');

        const dihitung = crypto.createHash('sha512')
            .update(String(n.order_id) + String(n.status_code) + String(n.gross_amount) + SERVER_KEY).digest('hex');
        const a = Buffer.from(dihitung), b = Buffer.from(String(n.signature_key));
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return galat(res, 403, 'Tanda tangan tidak cocok.');

        const p = await cariPesananByNomor(nomorDariIdMidtrans(n.order_id));
        if (!p) return res.json({ success: true }); // order tidak dikenal: balas 200 agar Midtrans tidak mengulang
        if (Math.round(Number(n.gross_amount)) !== Number(p.total)) return galat(res, 400, 'Jumlah tidak sama dengan pesanan.');

        await terapkanStatusBayar(p, petakanStatus(n));
        res.json({ success: true });
    } catch (err) {
        kirimGalat(res, err, 'Gagal memproses notifikasi.');
    }
}

// POST /api/pesanan/:nomor/batal  (login: pemilik) — pembeli membatalkan pesanannya sendiri.
// Boleh selama masih "diproses" dan (belum lunas ATAU lunas tetapi belum lewat 15 menit sejak dibayar).
// Stok kembali; transaksi Midtrans yang menggantung ikut dibatalkan.
async function batalkanSaya(req, res) {
    try {
        const p = await cariPesananByNomor(req.params.nomor);
        if (!p || p.user_id !== req.user.id) return galat(res, 404, 'Pesanan tidak ditemukan.');
        if (p.status === 'batal') return galat(res, 409, 'Pesanan ini sudah dibatalkan.');
        if (p.status !== 'diproses') return galat(res, 422, 'Pesanan sudah dikirim, jadi tidak bisa dibatalkan di sini. Hubungi toko.');

        const online = adalahOnline(p.metode);
        let bayar = p.status_bayar;
        let dibayarAt = p.dibayar_at;
        if (online && SERVER_KEY && bayar === 'menunggu') {
            try {   // jangan batalkan kalau uangnya ternyata sudah masuk
                const trx = await snap.transaction.status(idMidtrans(p));
                bayar = await terapkanStatusBayar(p, petakanStatus(trx));
                if (bayar === 'lunas') dibayarAt = new Date().toISOString();
            } catch (e) { /* transaksi belum pernah dibuka di Midtrans */ }
            if (bayar !== 'lunas') {
                try { await snap.transaction.cancel(idMidtrans(p)); } catch (e) { /* belum ada transaksi / sudah tidak bisa dibatalkan */ }
            }
        }
        const sudahLunas = bayar === 'lunas';
        if (sudahLunas) {
            const waktuBayar = new Date(dibayarAt || p.created_at).getTime();
            if (Date.now() > waktuBayar + BATAS_BATAL_SETELAH_BAYAR_MENIT * 60 * 1000) {
                return galat(res, 422, `Waktu pembatalan (${BATAS_BATAL_SETELAH_BAYAR_MENIT} menit setelah pembayaran) sudah habis. Hubungi toko.`);
            }
        }

        // Pesanan lunas tetap berstatus bayar "lunas" (uang sudah masuk; pengembalian dana diurus toko)
        const { error } = await supabase.rpc('batalkan_pesanan', { p_nomor: p.nomor, p_status_bayar: online && !sudahLunas ? 'gagal' : null });
        if (error) throw error;                                            // stok kembali di dalam fungsi
        const terbaru = await cariPesananByNomor(p.nomor);
        res.json({
            success: true,
            pesan: sudahLunas ? 'Pesanan dibatalkan dan stok dikembalikan. Pengembalian dana akan diurus toko.' : 'Pesanan dibatalkan.',
            data: bentukPesanan(terbaru)
        });
    } catch (err) {
        kirimGalat(res, err, 'Gagal membatalkan pesanan.');
    }
}

// POST /api/pembayaran/:nomor/ganti-metode  (login: pemilik) — pilih metode bayar lain selagi masih menunggu.
// Snap mengikat satu token ke metode yang pertama dipilih, jadi transaksi lama dibatalkan dan dibuat yang baru
// dengan order_id baru ("NOMOR-Uxxxxx"); webhook & cek status memetakan kembali ke nomor pesanan.
async function gantiMetode(req, res) {
    try {
        if (!SERVER_KEY) return galat(res, 503, 'Pembayaran online belum dikonfigurasi di server.');
        const p = await cariPesananByNomor(req.params.nomor);
        if (!p || p.user_id !== req.user.id) return galat(res, 404, 'Pesanan tidak ditemukan.');
        if (!adalahOnline(p.metode)) return galat(res, 422, 'Pesanan ini tidak memakai pembayaran online.');
        if (p.status !== 'diproses' || p.status_bayar !== 'menunggu') {
            return galat(res, 409, 'Hanya pesanan yang masih menunggu pembayaran yang bisa ganti metode.');
        }
        const statusSekarang = await periksaKedaluwarsa(p);
        if (statusSekarang !== 'menunggu') return galat(res, 409, 'Waktu pembayaran sudah habis.');

        // Jangan ganti kalau pembayaran lama ternyata sudah masuk
        try {
            const trx = await snap.transaction.status(idMidtrans(p));
            if (petakanStatus(trx) === 'lunas') {
                await terapkanStatusBayar(p, 'lunas');
                return galat(res, 409, 'Pembayaranmu sudah diterima (lunas), tidak perlu bayar ulang.');
            }
        } catch (e) { /* belum ada transaksi aktif: aman lanjut */ }
        try { await snap.transaction.cancel(idMidtrans(p)); } catch (e) { /* belum dipilih / sudah kedaluwarsa */ }

        const idBaru = `${p.nomor}-U${Date.now().toString().slice(-5)}`;
        const transaksi = await snap.createTransaction({
            transaction_details: { order_id: idBaru, gross_amount: Number(p.total) },
            item_details: p.items.map((i) => ({
                id: String(i.produk_id || 'item').slice(0, 50), price: Number(i.harga), quantity: i.jumlah, name: `${i.nama} (${i.ukuran})`.slice(0, 50)
            })),
            customer_details: { first_name: p.nama.slice(0, 50), email: p.user ? p.user.email : undefined, phone: p.hp },
            enabled_payments: saluranBayar(p.metode),
            expiry: { unit: 'hours', duration: 3 }
        });
        const { error } = await supabase.from('pesanan')
            .update({ midtrans_order_id: idBaru, snap_token: transaksi.token, updated_at: new Date().toISOString() }).eq('id', p.id);
        if (error) throw error;
        res.json({ success: true, snapToken: transaksi.token, clientKey: CLIENT_KEY, snapUrl: SNAP_URL });
    } catch (err) {
        kirimGalat(res, err, 'Gagal mengganti metode pembayaran.');
    }
}

module.exports = { buatPembayaran, statusPembayaran, notifikasiMidtrans, petakanStatus, batalkanSaya, gantiMetode };
