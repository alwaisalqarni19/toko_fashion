const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

// ==========================================================
// SATPAM 1: Mengecek apakah user sudah login (punya Token asli)
// ==========================================================
function cekLogin(req, res, next) {
    // 1. Ambil teks Authorization dari Header kiriman Frontend
    const authHeader = req.headers.authorization;

    // 2. Kalau Header kosong, artinya user belum login
    if (!authHeader) {
        return res.status(401).json({
            success: false,
            pesan: 'Kamu belum masuk akun. Silakan login terlebih dahulu.'
        });
    }

    // 3. Format wajib dari Frontend adalah "Bearer KODE_TOKEN"
    const diawaliBearer = authHeader.startsWith('Bearer ');
    if (diawaliBearer === false) {
        return res.status(401).json({
            success: false,
            pesan: 'Format token login tidak benar.'
        });
    }

    // 4. Pisahkan tulisan berdasarkan spasi: potongan[0] = "Bearer", potongan[1] = tokennya
    const potongan = authHeader.split(' ');
    const token = potongan[1];

    try {
        // 5. Cek apakah token asli menggunakan kunci JWT_SECRET di file .env
        const isiToken = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

        // 6. Simpan data pemilik token (id, nama, email, role) ke req.user
        req.user = isiToken;

        // 7. Lolos! Lanjut ke fungsi Controller
        next();
    } catch (err) {
        return res.status(401).json({
            success: false,
            pesan: 'Sesi login tidak valid atau sudah habis. Silakan masuk lagi.'
        });
    }
}

// ==========================================================
// SATPAM 2: Mengecek apakah user yang login adalah ADMIN
// ==========================================================
async function cekAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            pesan: 'Kamu belum masuk akun.'
        });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            pesan: 'Akses ditolak. Fitur ini khusus Admin.'
        });
    }

    // Cek ulang ke database: akun yang sudah dicabut/diturunkan perannya langsung kehilangan akses admin
    try {
        const { data, error } = await supabase.from('users').select('role').eq('id', req.user.id).maybeSingle();
        if (error) throw error;
        if (!data || data.role !== 'admin') {
            return res.status(403).json({ success: false, pesan: 'Akses ditolak. Fitur ini khusus Admin.' });
        }
    } catch (err) {
        console.error('[AISANCE] cekAdmin', err.message);
        return res.status(500).json({ success: false, pesan: 'Terjadi kesalahan di server.' });
    }

    // Lolos sebagai Admin! Lanjut ke fungsi Controller
    next();
}

// ==========================================================
// SATPAM 3: Login OPSIONAL (untuk checkout: tamu boleh, tapi kalau ada token harus asli)
// ==========================================================
function cekLoginOpsional(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader) return next();
    if (!authHeader.startsWith('Bearer ')) return next();
    try {
        req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
        // Token rusak/kedaluwarsa: perlakukan sebagai tamu, jangan blokir checkout
        req.user = undefined;
    }
    next();
}

module.exports = { cekLogin, cekAdmin, cekLoginOpsional };