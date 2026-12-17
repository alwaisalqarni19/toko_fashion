const express = require('express');
const router = express.Router();
const pesanan = require('../controllers/pesananControllers');
const bayar = require('../controllers/pembayaranControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

router.post('/', cekLogin, pesanan.buatPesanan);              // checkout wajib login (tamu hanya melihat-lihat)
router.get('/saya', cekLogin, pesanan.pesananSaya);           // harus sebelum '/:nomor'
router.get('/:nomor', cekLogin, pesanan.detailPesanan);
router.post('/:nomor/batal', cekLogin, bayar.batalkanSaya);   // pembeli membatalkan pesanannya (belum lunas)

module.exports = router;
