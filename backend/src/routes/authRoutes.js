const express = require('express');
const router = express.Router();
const authController = require('../controllers/authControllers');
const authMiddleware = require('../middlewares/authMiddleware');

// Rute umum (tidak perlu login dulu)
router.post('/daftar', authController.daftar);
router.post('/masuk', authController.masuk);
router.post('/google', authController.masukGoogle);

// Rute lupa kata sandi (OTP 3 tahap via Gmail)
router.post('/lupa-sandi', authController.kirimOtp);
router.post('/verifikasi-otp', authController.verifikasiOtp);
router.post('/atur-ulang-sandi', authController.aturUlangSandi);

// Rute yang dijaga satpam cekLogin dulu sebelum masuk ke cekSaya
router.get('/saya', authMiddleware.cekLogin, authController.cekSaya);

module.exports = router;