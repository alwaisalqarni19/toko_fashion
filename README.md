# AISANCE — Toko Fashion (Front End + Backend)

Project akhir website toko fashion. **Front end:** Vite + React + TypeScript, GSAP, React Router. **Backend:** Express 5 + Supabase (PostgreSQL).
Panduan lengkap: `PANDUAN.md`.

## Struktur
```
toko_fashion/
├─ frontend/   React + Vite + TS (tampilan toko & panel admin)
├─ backend/    Express API + SQL database (backend/database/*.sql)
└─ PANDUAN.md  langkah setup dari nol
```

## Menjalankan (dua terminal)
```
# Terminal 1 — backend (http://localhost:3000)
cd backend
npm install
npm run dev

# Terminal 2 — front end (http://localhost:5173)
cd frontend
npm install
npm run dev
```
Saat `npm run dev`, front end meneruskan `/api` ke `http://localhost:3000` lewat proxy (`vite.config.ts`).

## Pengaturan rahasia (`.env`, TIDAK ikut git)
Salin `.env.example` menjadi `.env` di tiap folder, lalu isi sendiri nilainya.
- `backend/.env`: `SUPABASE_URL`, `SUPABASE_KEY`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `GEMINI_API_KEY`, dst.
- `frontend/.env`: `VITE_API_URL` (hanya dipakai saat build produksi) dan `VITE_GOOGLE_CLIENT_ID` (harus sama dengan `GOOGLE_CLIENT_ID` di backend).
- Jangan menaruh kunci di chat, kode, atau commit. Kunci yang pernah bocor harus diganti.

## Database
Jalankan berurutan di Supabase SQL Editor: file di `backend/database/` (`02-lanjutan.sql`, `03-seed-produk.sql`, `04-perbaikan-pesanan.sql`, `05-alamat-pengiriman.sql`). Detail dan kolom tambahan ada di `PANDUAN.md`.

## Fitur
- **Toko:** katalog 88 produk, look di Beranda, Mix & Match, favorit, keranjang, ulasan & rating, chatbot asisten (Gemini lewat backend).
- **Akun:** daftar & masuk (JWT), **login Google**, **lupa sandi dengan OTP Gmail** (akun admin tidak dikirimi OTP).
- **Checkout:** alamat dengan **peta (Leaflet + OpenStreetMap)**: cari alamat, lokasi saya, geser pin, **buku alamat** tersimpan per akun.
- **Pembayaran:** Midtrans Snap (Sandbox): kartu dan virtual account, **ganti metode bayar**, status disinkronkan dari server.
- **Pesanan:** riwayat di `/pesanan-saya`, pelacak paket, **batal pesanan** oleh pembeli (belum lunas, atau lunas dalam 15 menit setelah bayar, dengan hitung mundur), tautan "Lihat titik di Maps".
- **Admin (`/admin`):** dasbor, produk (unggah foto ke Supabase Storage), pesanan, pelanggan, pesan kontak, ulasan, look, pengaturan. Hanya akun dengan `role = admin` di database.
- **Keamanan:** hash kata sandi bcrypt, RLS di semua tabel (hanya backend yang mengakses lewat service key), pembatas laju (rate limit), webhook Midtrans diverifikasi signature SHA-512.

## Tes
```
cd backend
npm test                # 21 tes ringan (tanpa database)
npm run test:integrasi  # tes lengkap ke database; jalankan server dulu di terminal lain
cd ../frontend
npm run build           # tsc --noEmit + vite build
```

## Build & deploy
`npm run build` di `frontend` menghasilkan `dist/` (siap Netlify, `public/_redirects` sudah ada). Saat deploy, isi `VITE_API_URL` dengan alamat backend yang sudah online, dan daftarkan alamat situs di Google Cloud (Authorized JavaScript origins) serta URL webhook di dashboard Midtrans (`/api/pembayaran/notifikasi`).

## Catatan gambar sementara
- **Foto sepatu** (`src/assets/img/sepatu/`) diambil dari zip toko referensi. Sepatunya bermerek dan fotonya milik pihak lain; tulisan merek kecil sudah dihapus dan 4 foto adalah varian warna rekayasa. **Ganti dengan foto milik sendiri sebelum situs dipublikasikan di luar keperluan tugas.** Cukup timpa file dengan nama yang sama, atau ubah path di `src/data/produk.ts`.
- **Foto baju Rel Streetwear** (`src/assets/img/streetwear/`) juga dari zip toko referensi, dipakai apa adanya. Ganti dengan foto milik sendiri sebelum situs dipakai di luar keperluan tugas.
- **Foto tas** (`src/assets/img/tas/`) juga dari zip toko referensi, dipakai apa adanya. Ganti sebelum situs dipakai di luar keperluan tugas.
- Foto model & produk section Intro Pria (`src/assets/img/pria/foto-look-*`, `produk-*`) juga dari referensi dan sebagian bermerek; perlakukan sama.

## Cerita (story ala Instagram)
- Section paling akhir di Beranda (`src/komponen/cerita/`), menu **CERITA** di navbar. Data di `src/data/cerita.ts`.
- Video & sampul di `public/video/` (folder awal bernama `vidio`, diganti `video`). Tiga cerita: Koleksi Baru (9:16), Lookbook (4:5), Koleksi Pria (9:16). Total ±4,9 MB; ikut ke `dist/video/` apa adanya.
- **Video tidak dimuat sebelum lingkaran ditekan** (di barisan hanya ada gambar sampul). Penampil: ketuk kiri/kanan, tahan = jeda, geser ke bawah = tutup; keyboard ← → Spasi Esc; fokus dikunci di dialog dan kembali ke lingkaran saat ditutup; tombol bisu; ajakan "Belanja sekarang" ke `/koleksi`.
- Status "sudah dilihat" disimpan di `localStorage` kunci `cerita-dilihat`.
- Teks "AISANCE" menempel di dalam video. Kalau brand berganti, videonya perlu dibuat ulang; nama di kepala penampil dibaca dari `src/data/toko.ts`.

## Logo AISANCE
- SVG yang dipakai situs ada di `public/logo/`. Bahan sumber (`logo-aisance.zip`, `pratinjau-logo.png`, `PANDUAN-LOGO.md`) disimpan di `desain/logo/`, di luar `public/`, supaya tidak ikut ke `dist/`. Dipanggil lewat komponen `src/components/Logo.tsx` (alt selalu `NAMA_TOKO`).
- Navbar: `logo-horizontal-mocha` (tinggi 44px; 36px di HP dan di layar 1180–1365px supaya menu muat). Footer: `logo-utama-sand`. Masuk, Daftar, 404, Pesanan Berhasil: `logo-utama-mocha` di atas judul.
- Admin: sidebar `ikon-sand`; kop atas `logo-horizontal` mocha/sand mengikuti tema (di HP < 560px cukup monogram).
- Favicon: `favicon.svg`, `favicon-32.png`, dan `favicon-180.png` (apple-touch-icon) di `public/`.

## Pelacak Pesanan
- Ilustrasi isometrik: paket di atas konveyor berpindah ke stasiun sesuai status (meja kemas → gerbang pemindai → rak penerima). Komponen `src/komponen/PelacakPesanan.tsx`, gambar di `src/komponen/pelacak/`.
- Dipakai di **Pesanan berhasil**, **Pesanan saya** (dipasang saat rincian pesanan pertama kali dibuka), dan **admin › detail pesanan** (paket bergerak saat status diubah, tanpa muat ulang).
- Props: `status` (`"Diproses" | "Dikirim" | "Selesai" | "Dibatalkan"`; ubah dari data pesanan dengan `keStatusPelacak`), `nomor?` (tertulis di stiker paket), `ringkas?` (tanpa pojok judul dan daftar tahap), `berhentiDi?` (stasiun tempat paket berhenti saat dibatalkan, `"Diproses"` atau `"Dikirim"`).
- Aksesibel (`role="img"` + label, status juga berupa teks), mengikuti *prefers-reduced-motion*, dan berhenti bergerak saat tidak terlihat.
- `iso-kit.ts` dan `iso.css` adalah kit ilustrasi isometrik berlisensi MIT.
## Ulasan & Rating
- **Siapa yang boleh mengulas:** hanya pembeli yang masuk akun dan punya pesanan berstatus **Selesai** yang memuat produk itu. Satu ulasan per produk per pesanan. Pemilik bisa mengubah atau menghapus ulasannya sendiri. Belum masuk / belum membeli / pesanan belum selesai → formulir diganti teks singkat yang menjelaskan alasannya.
- **Detail Produk:** rating kecil di bawah harga (tautan ke ulasan), ringkasan (rata-rata, jumlah ulasan, batang sebaran 5 sampai 1), formulir (input bintang berupa radio group: Tab lalu panah kiri/kanan), dan daftar ulasan terbaru dulu. Komponen di `src/komponen/ulasan/`.
- **Kartu produk:** bintang SVG + angka di Koleksi, "Mungkin kamu suka", Favorit, dan section Rating Tertinggi. Tidak tampil kalau produk belum punya ulasan.
- **Beranda › Rating Tertinggi** (`src/sections/RatingTertinggi.tsx`): setelah Kacamata, sebelum Cerita. Maksimal 6 produk dengan rata-rata tertinggi, **minimal 2 ulasan**; seri → ulasan lebih banyak dulu, lalu yang diulas paling baru. Tidak ada yang memenuhi syarat → section dan pemisahnya tidak dirender, penomoran kembali ke 8 section.
- **Admin › Ulasan** (`/admin/ulasan`): tabel produk, pengguna, bintang, komentar, tanggal; saring per bintang, cari, urutkan; hapus dengan konfirmasi (rating di toko langsung dihitung ulang).
- **Data:** ulasan disimpan di database lewat `src/layanan/ulasanApi.ts` → `/api/ulasan` (login diperlukan untuk menulis). tes
