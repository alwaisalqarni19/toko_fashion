# AISANCE — Panduan Menjalankan (Front End + Backend + Database)

Isi paket:
- `backend/`   Express + Supabase (kode teman, sudah dilengkapi)
- `frontend/`  Vite + React + TypeScript (sudah tersambung penuh ke Backend)
- `backend/database/` SQL: `02-lanjutan.sql` lalu `03-seed-produk.sql`

## 1. Database (Supabase)
1. Pastikan tabel dasar dari `skema.sql` lama sudah ada (users, produk, produk_ukuran, look, look_produk, pesanan, pesanan_item, favorit, pesan_kontak).
2. SQL Editor → jalankan **`backend/database/02-lanjutan.sql`** (kolom Google/OTP, kacamata, pembayaran, riwayat, ulasan, pengaturan, fungsi transaksi stok, RLS). Aman dijalankan ulang.
3. SQL Editor → jalankan **`backend/database/03-seed-produk.sql`** (88 produk, 365 baris ukuran, 15 look). Aman dijalankan ulang; data yang sudah diedit admin tidak ditimpa.
4. Storage → buat bucket **`produk`**, centang **Public** (untuk foto produk yang diunggah admin).
5. Jadikan akun admin: daftar dulu lewat web, lalu di SQL Editor:
   `UPDATE users SET role = 'admin' WHERE email = 'emailmu@gmail.com';` lalu keluar-masuk lagi (token lama masih berisi role lama).

## 2. Backend
```
cd backend
cp .env.example .env     # isi semua nilainya (lihat di bawah)
npm install
npm run dev              # http://localhost:3000
npm test                 # uji keamanan/validasi (tidak butuh database)
```
Isi `.env`:
| Variabel | Dari mana |
|---|---|
| SUPABASE_URL, SUPABASE_KEY | Supabase → Settings → API. **Pakai `service_role` key** (bukan anon). Semua tabel dikunci RLS, jadi anon key tidak bisa baca/tulis apa pun. |
| JWT_SECRET | string acak ≥ 32 karakter (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| FRONTEND_URL | alamat front end, mis. `http://localhost:5173` (produksi: domain Netlify). Wajib diisi saat produksi (CORS). |
| GOOGLE_CLIENT_ID | Google Cloud Console → OAuth Client (Web). Tambahkan origin front end. |
| GMAIL_USER, GMAIL_APP_PASSWORD | Gmail → App password (untuk email OTP) |
| MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY | dashboard Midtrans → **Sandbox** → Settings → Access Keys. `MIDTRANS_IS_PRODUCTION=false` |
| GEMINI_API_KEY | Google AI Studio. `GEMINI_MODEL` boleh diganti. |

> **Penting (keamanan):** file `.env` yang ada di zip lama berisi kunci asli (Supabase, Gmail, JWT). Karena sudah terkirim lewat chat/zip, **ganti semuanya**: buat ulang service key & JWT_SECRET, cabut App Password Gmail lalu buat baru. `.env` tidak ikut paket ini dan sudah di `.gitignore`.

## 3. Midtrans (payment gateway)
1. Isi key Sandbox di `.env`, jalankan ulang backend.
2. Di dashboard Midtrans → Settings → Configuration → **Payment Notification URL** isi: `https://ALAMAT-BACKEND-PUBLIK/api/pembayaran/notifikasi`.
   `localhost` tidak bisa dijangkau Midtrans. Untuk uji lokal pakai tunnel (ngrok/cloudflared) atau abaikan: halaman "Pesanan saya" dan "Pesanan berhasil" juga menanyakan status ke Midtrans lewat `GET /api/pembayaran/:nomor`, jadi status tetap ter-update.
3. Uji: login → checkout → metode **Pembayaran online** → jendela Snap terbuka → bayar dengan kartu uji Midtrans / simulator → status jadi **Lunas**; admin baru bisa mengubah ke **Dikirim**.
4. Gagal / kedaluwarsa (24 jam) → pesanan otomatis **Batal** dan stok kembali.

## 4. Front End
```
cd frontend
cp .env.example .env     # VITE_API_URL, VITE_GOOGLE_CLIENT_ID
npm install
npm run dev              # http://localhost:5173 (proxy /api -> VITE_API_URL)
npm run build            # hasil di dist/ untuk Netlify (ada public/_redirects)
```

## 5. Peta & Chatbot
- **Peta** (Leaflet + OpenStreetMap, tanpa API key): halaman Kontak menampilkan lokasi toko dari tabel `pengaturan` (kunci `lokasi_toko`). **Ganti alamat & koordinat asli**:
  `UPDATE pengaturan SET nilai = '{"nama":"AISANCE","alamat":"ALAMAT ASLI","lat":-8.58,"lng":116.11}' WHERE kunci='lokasi_toko';`
  Di Checkout pembeli bisa menandai titik antar (opsional); tersimpan di `pesanan.lat/lng`.
- **Chatbot**: tombol di pojok kanan bawah toko → `POST /api/chatbot` → Gemini. Jawaban memakai katalog asli dari database. Dibatasi 12 pertanyaan/menit/IP.

## 6. Daftar endpoint
Publik: `GET /api/produk`, `/api/produk/:id`, `/api/produk/:id/ulasan`, `/api/ulasan/ringkasan`, `/api/ulasan/tertinggi`, `/api/look`, `/api/pengaturan`, `POST /api/kontak`, `POST /api/chatbot`, `POST /api/auth/{daftar,masuk,google,lupa-sandi,verifikasi-otp,atur-ulang-sandi}`, `POST /api/pembayaran/notifikasi` (dijaga signature Midtrans).
Login: `GET /api/auth/saya`, `POST /api/pesanan` (tamu boleh; online wajib login), `GET /api/pesanan/saya`, `GET /api/pesanan/:nomor`, `POST /api/pembayaran`, `GET /api/pembayaran/:nomor`, `GET /api/produk/:id/boleh-ulas`, `POST /api/produk/:id/ulasan`, `PUT|DELETE /api/ulasan/:id`, `GET /api/favorit`, `POST|DELETE /api/favorit/:id`, `POST /api/favorit/sinkron`.
Admin (login + role admin): `/api/admin/produk` (CRUD), `/unggah-gambar`, `/pesanan`, `/pesanan/:nomor/status`, `/pelanggan`, `/notifikasi`, `/pesan-kontak`, `/ulasan`, `/look/:jenis/:urutan`, `/pengaturan`.

## 7. Yang sudah diuji dan yang BELUM
Sudah diuji otomatis:
- SQL migrasi + seed (jalan 2x tanpa error) dan fungsi transaksi di Postgres tiruan: stok berkurang atomik, rollback saat stok kurang, batal mengembalikan stok sekali saja, "belum dibayar tidak bisa dikirim", ulasan unik per pesanan.
- Backend: 21 uji keamanan/validasi (`npm test`): semua rute admin menolak tanpa login (401) dan pembeli (403), notifikasi Midtrans palsu ditolak, validasi isian.
- Front end: `tsc` bersih dan `npm run build` sukses.

**Belum bisa diuji dari sini** (butuh akun/kunci asli milikmu): alur nyata ke Supabase (query & embed relasi), Midtrans Sandbox, Gemini, Gmail OTP, Google Login, dan unggah ke Storage. Lakukan uji berurutan di bagian 3 dan checklist di bawah; kalau ada galat, kirim pesan galatnya.

## 8. Checklist uji manual (±20 menit)
1. Daftar akun → masuk → keluar → masuk Google → lupa sandi (OTP masuk Gmail).
2. Checkout COD sebagai tamu → admin melihat pesanan → Diproses → Dikirim → Selesai.
3. Checkout "Pembayaran online" → bayar di Snap → Lunas → admin boleh kirim.
4. Checkout online lalu tutup Snap, tunggu/kedaluwarsakan → Batal, stok kembali.
5. Pesanan Selesai → tulis ulasan → bintang muncul di kartu; 2 ulasan di satu produk → muncul di "Rating Tertinggi".
6. Admin: tambah produk + unggah foto, ubah stok, ubah look, pesan kontak, ulasan, pengaturan.
7. Kontak: peta muncul, kirim pesan → muncul di admin. Chatbot menjawab.

## 9. Belum dikerjakan / keputusan tim
- Foto & harga produk asli (sekarang foto sementara dari toko referensi; ganti sebelum dipakai di luar tugas).
- Email/WhatsApp di halaman Kontak masih contoh.
- Deploy: front end ke Netlify, backend ke Render/Railway/VPS (isi `FRONTEND_URL`, `VITE_API_URL`, Payment Notification URL Midtrans, origin Google OAuth). Midtrans Production butuh verifikasi bisnis; untuk tugas cukup Sandbox.
- "Look saya" (Mix & Match) tetap di browser pengguna, belum di database.
- Dasbor admin menghitung dari semua pesanan di browser (cukup untuk skala tugas; untuk ribuan pesanan sebaiknya dipindah ke query server).
- Controller produk bawaan teman masih mengembalikan `err.message` saat 500; set `NODE_ENV=production` dan sebaiknya pakai `kirimGalat` dari `src/utils/bantu.js` (seperti controller baru).
