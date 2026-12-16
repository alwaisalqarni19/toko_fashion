require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
require('./src/config/supabase');
const produkRoutes = require('./src/routes/produkRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const authRoutes = require('./src/routes/authRoutes');
const pesananRoutes = require('./src/routes/pesananRoutes');
const pembayaranRoutes = require('./src/routes/pembayaranRoutes');
const ulasanRoutes = require('./src/routes/ulasanRoutes');
const publikRoutes = require('./src/routes/publikRoutes');
const lokasiRoutes = require('./src/routes/lokasiRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Di belakang tunnel/proxy (Netlify, Render, ngrok, dll.) supaya rate limit membaca IP asli
app.set('trust proxy', 1);
app.use(helmet());

// CORS: isi FRONTEND_URL di .env (boleh banyak, pisahkan koma). Kosong = semua asal (hanya untuk pengembangan).
const asalBoleh = (process.env.FRONTEND_URL || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
app.use(cors(asalBoleh.length ? {
    origin: (asal, cb) => (!asal || asalBoleh.includes(asal) ? cb(null, true) : cb(new Error('Asal tidak diizinkan oleh CORS'))),
} : undefined));
app.use(express.json({ limit: '5mb' })); // unggah foto produk dikirim sebagai base64 (maks 3 MB per foto)

// Batas umum + batas ketat untuk login/OTP (cegah tebak sandi dan spam email)
const jsonBatas = (pesan) => ({ success: false, pesan });
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: jsonBatas('Terlalu banyak permintaan. Coba lagi sebentar.') }));
const batasAuth = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false, message: jsonBatas('Terlalu banyak percobaan. Coba lagi 15 menit lagi.') });

app.get('/', (req, res) => {
    res.json({ message: 'Backend AISANCE berjalan.' });
});

app.use('/api/auth', batasAuth, authRoutes);
app.use('/api/produk', produkRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/pesanan', pesananRoutes);
app.use('/api/pembayaran', pembayaranRoutes);
app.use('/api/ulasan', ulasanRoutes);
app.use('/api/lokasi', lokasiRoutes);
app.use('/api', publikRoutes);

// Rute tidak ada / galat tak terduga: balasan JSON seragam, tanpa membocorkan detail
app.use((req, res) => res.status(404).json({ success: false, pesan: 'Alamat tidak ditemukan.' }));
app.use((err, req, res, next) => {
    if (err && err.type === 'entity.too.large') return res.status(413).json({ success: false, pesan: 'Data terlalu besar.' });
    if (err && err.message === 'Asal tidak diizinkan oleh CORS') return res.status(403).json({ success: false, pesan: err.message });
    if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ success: false, pesan: 'Format JSON tidak benar.' });
    console.error('[AISANCE]', err);
    res.status(500).json({ success: false, pesan: 'Terjadi kesalahan di server.' });
});

if (require.main === module) {
    // Server menolak jalan kalau kunci JWT kosong/lemah (token mudah dipalsukan)
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        console.error('[AISANCE] JWT_SECRET di .env wajib diisi, minimal 32 karakter acak. Server dihentikan.');
        process.exit(1);
    }
    if (!asalBoleh.length) console.warn('[AISANCE] FRONTEND_URL kosong: CORS terbuka untuk semua asal. Isi sebelum dipublikasikan.');
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server berjalan di http://localhost:${PORT}`);
    });
}
module.exports = app;
