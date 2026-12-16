const express = require('express');
const router = express.Router();
const produkController = require('../controllers/produkControllers');
const ulasan = require('../controllers/ulasanControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

// Jika ada request GET ke /api/produk -> jalankan getAllProduk
router.get('/', produkController.getAllProduk);

// Ulasan per produk (path lebih panjang, tidak bentrok dengan '/:id')
router.get('/:id/ulasan', ulasan.ulasanProduk);
router.get('/:id/boleh-ulas', cekLogin, ulasan.bolehMengulas);
router.post('/:id/ulasan', cekLogin, ulasan.kirimUlasan);

// Jika ada request GET ke /api/produk/:id -> jalankan getProdukById
router.get('/:id', produkController.getProdukById);

module.exports = router;
