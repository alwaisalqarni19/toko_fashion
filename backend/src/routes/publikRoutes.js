const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const kf = require('../controllers/kontakFavoritControllers');
const admin = require('../controllers/adminControllers');
const chatbot = require('../controllers/chatbotControllers');
const { cekLogin } = require('../middlewares/authMiddleware');

const pesanJson = (pesan) => ({ success: false, pesan });
const batasKontak = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: pesanJson('Terlalu banyak pesan. Coba lagi nanti.') });
const batasChatbot = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false, message: pesanJson('Pelan-pelan, ya. Tunggu sebentar sebelum bertanya lagi.') });

router.post('/kontak', batasKontak, kf.kirimPesanKontak);
router.get('/look', admin.lookPublik);
router.get('/pengaturan', admin.pengaturanPublik);            // lokasi toko untuk peta
router.post('/chatbot', batasChatbot, chatbot.tanya);

router.get('/favorit', cekLogin, kf.ambilFavorit);
router.post('/favorit/sinkron', cekLogin, kf.sinkronFavorit); // sebelum '/favorit/:produkId'
router.post('/favorit/:produkId', cekLogin, kf.tambahFavorit);
router.delete('/favorit/:produkId', cekLogin, kf.buangFavorit);

module.exports = router;
