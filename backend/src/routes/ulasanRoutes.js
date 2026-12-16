const express = require('express');
const router = express.Router();
const ulasan = require('../controllers/ulasanControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

router.get('/ringkasan', ulasan.ringkasanSemua);              // publik
router.get('/tertinggi', ulasan.ratingTertinggi);             // publik
router.put('/:id', cekLogin, ulasan.ubahUlasan);              // pemilik
router.delete('/:id', cekLogin, ulasan.hapusUlasan);          // pemilik atau admin

module.exports = router;
