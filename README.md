# AISANCE — Website E-Commerce Toko Fashion

**AISANCE** adalah aplikasi web e-commerce toko fashion full-stack untuk busana sehari-hari wanita dan pria (*daily wear*). Proyek ini mencakup etalase toko interaktif dengan animasi modern, fitur *Mix & Match* outfit, sistem checkout dengan peta dan pembayaran online, asisten belanja AI, serta panel admin lengkap yang terhubung ke REST API dan database PostgreSQL.

## Teknologi yang Digunakan

- **Frontend:** React 19, TypeScript, Vite 8, React Router 7, GSAP, Leaflet (OpenStreetMap), `@fontsource` (Bebas Neue, Inter, Pacifico)
- **Backend:** Node.js, Express 5, Supabase (PostgreSQL & Storage), JWT (`jsonwebtoken`), `bcryptjs`, Helmet, `express-rate-limit`
- **Integrasi Layanan:** Midtrans Snap (Sandbox), Google Identity Services (OAuth), Nodemailer (Gmail OTP), Google Gemini API (Chatbot)

## Struktur Proyek

```text
toko_fashion/
├─ frontend/          # Aplikasi React + Vite + TypeScript (toko & panel admin)
├─ backend/           # Express REST API + skrip SQL database (backend/database/*.sql)
├─ docs/screenshots/  # Dokumentasi screenshot tampilan website
├─ desain/            # Aset sumber logo AISANCE
├─ PANDUAN.md         # Panduan setup mendalam dan checklist pengujian
└─ README.md          # Dokumentasi utama proyek
```

---

## Fitur-Fitur Utama

### 1. Etalase & Pengalaman Belanja Interaktif
- **Beranda Interaktif:** Menampilkan *Hero* dengan tampilan *Look* melingkar/grid, *Gantungan Wanita & Pria*, *Intro Pria*, *Rel Streetwear*, *Roda Sepatu*, *Rel Tas*, *Kacamata*, *Rating Tertinggi*, dan *Cerita* (*story* video ala Instagram).
- **Katalog & Pencarian Lengkap (`/koleksi`):** 88 produk bawaan di 7 rak (`Lookbook`, `Wanita`, `Pria`, `Streetwear`, `Sepatu`, `Tas`, `Kacamata`) dengan filter kategori, rentang harga, ukuran, dan pengurutan.
- **Detail Produk (`/produk/:id`):** Galeri gambar, informasi harga & stok per ukuran, panduan ukuran, serta daftar ulasan pembeli.
- **Mix & Match Outfit Builder (`/mix-match`):** Pengguna dapat memadupadankan atasan, luaran, bawahan, sepatu, dan aksesori secara langsung di papan outfit.
- **Favorit & Keranjang:** Menyimpan produk favorit (tersinkronisasi ke akun saat login) dan mengelola keranjang belanja dengan validasi stok.
- **Chatbot Asisten Belanja AI:** Asisten virtual berbasis Gemini API di backend yang menjawab pertanyaan pengguna berdasarkan katalog produk asli (dilengkapi pembatasan laju/*rate limit*).

### 2. Akun, Checkout & Pembayaran
- **Autentikasi Lengkap:** Daftar dan masuk menggunakan email & kata sandi (JWT), **Login dengan Google**, serta **Lupa Sandi dengan OTP Gmail**.
- **Checkout dengan Peta Interaktif:** Penentuan alamat pengiriman menggunakan peta **Leaflet + OpenStreetMap** (cari alamat, deteksi lokasi saat ini, geser pin) dan **buku alamat** tersimpan per akun.
- **Pembayaran Midtrans Snap & COD:** Mendukung metode *Cash on Delivery* (COD) dan pembayaran online Midtrans Sandbox (kartu & Virtual Account), ganti metode bayar, serta sinkronisasi status otomatis dari server.
- **Pelacak & Riwayat Pesanan (`/pesanan-saya`):** Dilengkapi ilustrasi **Pelacak Pesanan Isometrik** (`Diproses` → `Dikirim` → `Selesai`), tautan titik lokasi di Maps, serta fitur **batal pesanan** oleh pembeli (untuk pesanan belum lunas atau maksimal 15 menit setelah lunas).
- **Ulasan & Rating Terverifikasi:** Pembeli dengan pesanan berstatus `Selesai` dapat memberikan rating bintang dan ulasan (1 ulasan per produk per pesanan).

### 3. Panel Admin (`/admin`) & Keamanan
- **Panel Admin Lengkap:** Dasbor ringkasan, manajemen produk (CRUD + unggah foto ke Supabase Storage), manajemen pesanan dan pembaruan status, daftar pelanggan, pesan kontak, moderasi ulasan, pengaturan *Look*, dan pengaturan toko (hanya untuk akun dengan `role = admin`).
- **Keamanan:** Hash kata sandi menggunakan `bcryptjs`, *Row Level Security* (RLS) di seluruh tabel Supabase, proteksi header dengan `helmet`, *rate limiting*, dan verifikasi *signature* SHA-512 pada webhook notifikasi Midtrans.

---

## Cara Menjalankan Website (Setup)

### Prasyarat
- **Node.js** (disarankan v18 atau lebih baru) dan **npm**
- Akun **Supabase** (untuk database PostgreSQL & Storage)
- *(Opsional untuk fitur penuh)* Akun **Midtrans Sandbox**, **Google Cloud** (OAuth Client ID), **Gmail App Password** (OTP), dan **Google AI Studio** (Gemini API Key)

### 1. Clone Repositori
```bash
git clone https://github.com/alwaisalqarni19/toko_fashion.git
cd toko_fashion
```

### 2. Setup Database (Supabase)
1. Buka **SQL Editor** di dashboard Supabase dan jalankan skrip pada `backend/database/` secara berurutan:
   - `02-lanjutan.sql`
   - `03-seed-produk.sql`
   - `04-perbaikan-pesanan.sql`
   - `05-alamat-pengiriman.sql`
2. Buka menu **Storage** di Supabase, buat bucket baru bernama `produk` dan centang opsi **Public** (untuk menyimpan foto produk yang diunggah admin).
3. Untuk menjadikan akun sebagai admin, daftar terlebih dahulu melalui website lalu jalankan query berikut di SQL Editor:
   ```sql
   UPDATE users SET role = 'admin' WHERE email = 'emailmu@gmail.com';
   ```

### 3. Konfigurasi Environment Variables (`.env`)
Salin file `.env.example` menjadi `.env` pada masing-masing folder (`backend/` dan `frontend/`), lalu isi nilainya:

- **`backend/.env`** (salin dari `backend/.env.example`):
  | Variabel | Keterangan |
  |---|---|
  | `PORT` | Port backend (default `3000`) |
  | `FRONTEND_URL` | Asal URL frontend, misal `http://localhost:5173` |
  | `SUPABASE_URL`, `SUPABASE_KEY` | URL project & **`service_role` key** dari Supabase (bukan `anon` key) |
  | `JWT_SECRET` | String acak minimal 32 karakter |
  | `GOOGLE_CLIENT_ID` | Client ID OAuth dari Google Cloud Console |
  | `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Akun Gmail & App Password untuk pengiriman OTP |
  | `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` | Access Keys Midtrans Sandbox (`MIDTRANS_IS_PRODUCTION=false`) |
  | `GEMINI_API_KEY`, `GEMINI_MODEL` | API Key dari Google AI Studio untuk fitur chatbot |

- **`frontend/.env`** (salin dari `frontend/.env.example`):
  | Variabel | Keterangan |
  |---|---|
  | `VITE_API_URL` | Alamat backend (default `http://localhost:3000`, dipakai saat build produksi) |
  | `VITE_GOOGLE_CLIENT_ID` | Harus sama dengan `GOOGLE_CLIENT_ID` di backend |

> **Catatan:** Jangan pernah melakukan *commit* file `.env` atau membagikan kunci rahasia ke repositori.

### 4. Instalasi & Menjalankan Secara Lokal
Jalankan backend dan frontend di **dua terminal terpisah**:

**Terminal 1 — Backend (`http://localhost:3000`):**
```bash
cd backend
npm install
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm install
npm run dev
```
Saat mode pengembangan (`npm run dev`), frontend otomatis meneruskan permintaan `/api` ke `http://localhost:3000` melalui proxy di `frontend/vite.config.ts`. Jika backend belum dijalankan, katalog produk di frontend tetap dapat dibuka menggunakan data cadangan lokal (`seed-produk.json`).

### 5. Pengujian & Build Produksi
```bash
# Uji validasi & keamanan backend (21 tes ringan tanpa database)
cd backend
npm test

# Uji integrasi lengkap (pastikan server backend sudah berjalan)
npm run test:integrasi

# Build produksi frontend (hasil di frontend/dist/)
cd ../frontend
npm run build
```
Panduan konfigurasi lanjutan, deployment, dan checklist pengujian manual tersedia di [`PANDUAN.md`](PANDUAN.md).

---

## Screenshot Tampilan Website

### 1. Halaman Beranda (`/`)
Tampilan *Hero* utama AISANCE dengan navigasi lengkap, mode tampilan *Look* (Lingkar/Grid), serta tombol asisten chatbot.
![Beranda AISANCE](docs/screenshots/beranda.png)

### 2. Halaman Katalog Koleksi (`/koleksi`)
Menampilkan 88 produk dari 7 rak dengan kolom pencarian serta filter berdasarkan kategori, harga, ukuran, dan urutan.
![Katalog Koleksi AISANCE](docs/screenshots/koleksi.png)

### 3. Halaman Detail Produk (`/produk/:id`)
Menampilkan foto produk, harga, pilihan ukuran beserta panduan ukuran, pengaturan jumlah, serta tombol tambah ke keranjang dan favorit.
![Detail Produk AISANCE](docs/screenshots/detail-produk.png)

### 4. Halaman Mix & Match (`/mix-match`)
Fitur interaktif untuk memadupadankan item atasan, luaran, bawahan, sepatu, dan aksesori pada papan outfit.
![Mix & Match AISANCE](docs/screenshots/mix-match.png)

### 5. Halaman Masuk (`/masuk`)
Antarmuka autentikasi pengguna dengan email & kata sandi, tautan lupa sandi (OTP), dan opsi masuk dengan Google.
![Halaman Masuk AISANCE](docs/screenshots/masuk.png)

---

## Catatan Teknis Tambahan

<details>
<summary>Detail arsitektur komponen & catatan aset sementara</summary>

- **Catatan Gambar Sementara:** Foto pada beberapa kategori (`src/assets/img/sepatu/`, `streetwear/`, `tas/`, dan sebagian `pria/`) berasal dari referensi tugas. Ganti aset gambar tersebut dengan foto milik sendiri sebelum dipublikasikan untuk keperluan komersial di luar tugas.
- **Cerita (`src/komponen/cerita/`):** Video & sampul berada di `frontend/public/video/` dan baru dimuat ketika lingkaran cerita diklik; status sudah dilihat disimpan di `localStorage` (`cerita-dilihat`).
- **Logo (`src/components/Logo.tsx`):** Menggunakan aset SVG di `frontend/public/logo/`, sedangkan file sumber berada di `desain/logo/`.
- **Pelacak Pesanan (`src/komponen/PelacakPesanan.tsx`):** Menggunakan ilustrasi konveyor isometrik (`iso-kit.ts` berlisensi MIT) yang mendukung *prefers-reduced-motion*.
- **Ulasan (`src/komponen/ulasan/`):** Terhubung ke `/api/ulasan`; rating di kartu produk dan section *Rating Tertinggi* di Beranda (minimal 2 ulasan) dihitung langsung dari database.

</details>
