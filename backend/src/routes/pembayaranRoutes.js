const express = require('express');
const router = express.Router();
const bayar = require('../controllers/pembayaranControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

router.post('/notifikasi', bayar.notifikasiMidtrans);         // publik: dipanggil server Midtrans (dijaga signature_key)
router.post('/', cekLogin, bayar.buatPembayaran);
router.post('/:nomor/ganti-metode', cekLogin, bayar.gantiMetode);
router.get('/:nomor', cekLogin, bayar.statusPembayaran);

module.exports = router;
