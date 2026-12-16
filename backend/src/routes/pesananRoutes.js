const express = require('express');
const router = express.Router();
const pesanan = require('../controllers/pesananControllers');
const bayar = require('../controllers/pembayaranControllers');
const { cekLogin, cekLoginOpsional } = require('../middlewares/authMiddleware');

router.post('/', cekLoginOpsional, pesanan.buatPesanan);      // tamu boleh; "Pembayaran online" wajib login
router.get('/saya', cekLogin, pesanan.pesananSaya);           // harus sebelum '/:nomor'
router.get('/:nomor', cekLogin, pesanan.detailPesanan);
router.post('/:nomor/batal', cekLogin, bayar.batalkanSaya);   // pembeli membatalkan pesanannya (belum lunas)

module.exports = router;
