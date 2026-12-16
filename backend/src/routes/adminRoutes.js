const express = require('express');
const router = express.Router();
const produkController = require('../controllers/produkControllers');
const admin = require('../controllers/adminControllers');
const kf = require('../controllers/kontakFavoritControllers');
const ulasan = require('../controllers/ulasanControllers');
const { cekLogin, cekAdmin } = require('../middlewares/authMiddleware');

// SEMUA rute admin wajib login + role admin (sebelumnya terbuka untuk siapa saja)
router.use(cekLogin, cekAdmin);

router.get('/produk', produkController.getAllProdukAdmin);
router.post('/produk', produkController.tambahProduk);
router.put('/produk/:id', produkController.ubahProduk);
router.delete('/produk/:id', produkController.hapusProduk);
router.post('/unggah-gambar', admin.unggahGambar);

router.get('/pesanan', admin.semuaPesanan);
router.put('/pesanan/:nomor/status', admin.ubahStatusPesanan);
router.get('/pelanggan', admin.daftarPelanggan);
router.get('/notifikasi', admin.notifikasi);

router.get('/pesan-kontak', kf.daftarPesanKontak);
router.put('/pesan-kontak/:id', kf.tandaiPesanKontak);
router.delete('/pesan-kontak/:id', kf.hapusPesanKontak);

router.get('/ulasan', ulasan.semuaUlasan);
router.delete('/ulasan/:id', ulasan.hapusUlasan);

router.put('/look/:jenis/:urutan', admin.ubahLook);
router.get('/pengaturan', admin.pengaturanAdmin);
router.put('/pengaturan', admin.simpanPengaturan);

module.exports = router;
