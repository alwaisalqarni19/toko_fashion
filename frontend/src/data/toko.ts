// Data umum toko.
// Nama brand final ditulis SEKALI di sini; semua komponen (navbar, footer, judul tab, admin, Cerita)
// membaca konstanta ini. "AISANCE" juga menempel di dalam video Cerita (public/video/).
export const NAMA_TOKO = "AISANCE";

// Menu navbar.
// `tujuan` = id section di Beranda yang dituju saat diklik; `ke` = halaman lain (route).
// Anak menu (submenu Koleksi) juga boleh `ke` (halaman) atau `tujuan` (section Beranda).
export type ItemMenu = { label: string; tujuan?: string; ke?: string; anak?: { label: string; ke?: string; tujuan?: string }[] };
export const MENU: ItemMenu[] = [
  { label: "Beranda", tujuan: "beranda" },
  // Halaman rak: semua produk per kategori. "Mix & Match" dan "Kacamata" ada di bawahnya
  // supaya navbar tidak penuh di 1180–1440px
  {
    label: "Koleksi",
    ke: "/koleksi",
    anak: [
      { label: "Mix & Match", ke: "/mix-match" },
      { label: "Kacamata", tujuan: "kacamata" }, // section di Beranda, setelah Tas
    ],
  },
  { label: "Wanita", tujuan: "wanita" },
  { label: "Pria", tujuan: "intro-pria" }, // awal koleksi pria
  { label: "Streetwear", tujuan: "streetwear" },
  { label: "Sepatu", tujuan: "sepatu" },
  { label: "Tas", tujuan: "tas" },
  { label: "Cerita", tujuan: "cerita" }, // video ala story, paling bawah Beranda
];

// Teks footer
export const SLOGAN = "Busana sehari-hari untuk wanita dan pria.";
export const TAHUN = new Date().getFullYear();
