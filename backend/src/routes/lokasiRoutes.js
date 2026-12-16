const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const lokasi = require('../controllers/lokasiControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

// Nominatim hanya mengizinkan sekitar 1 permintaan per detik, jadi dibatasi per IP.
const batasGeo = rateLimit({
    windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
    message: { success: false, pesan: 'Terlalu banyak pencarian alamat. Tunggu sebentar, ya.' }
});

router.get('/cari', batasGeo, lokasi.cariLokasi);
router.get('/reverse', batasGeo, lokasi.reverseLokasi);
router.get('/alamat', cekLogin, lokasi.daftarAlamat);
router.post('/alamat', cekLogin, lokasi.simpanAlamat);
router.delete('/alamat/:id', cekLogin, lokasi.hapusAlamat);

module.exports = router;
