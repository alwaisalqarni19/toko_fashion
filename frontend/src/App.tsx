import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Outlet, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Pemberitahuan from "./components/Pemberitahuan";
import Chatbot from "./komponen/chatbot/Chatbot";
import Beranda from "./pages/Beranda";

// Halaman selain Beranda baru dimuat saat dibuka (file JS awal jadi lebih kecil)
const DetailProduk = lazy(() => import("./pages/DetailProduk"));
const Keranjang = lazy(() => import("./pages/Keranjang"));
const Checkout = lazy(() => import("./pages/Checkout"));
const PesananBerhasil = lazy(() => import("./pages/PesananBerhasil"));
const HalamanRak = lazy(() => import("./pages/Rak"));
const MixMatch = lazy(() => import("./pages/MixMatch"));
const TidakDitemukan = lazy(() => import("./pages/TidakDitemukan"));
// Kelompok D: akun tiruan, riwayat pesanan, favorit, tentang & kontak
const Masuk = lazy(() => import("./pages/Akun").then((m) => ({ default: m.Masuk })));
const Daftar = lazy(() => import("./pages/Akun").then((m) => ({ default: m.Daftar })));
const LupaSandi = lazy(() => import("./pages/LupaSandi"));
const PesananSaya = lazy(() => import("./pages/PesananSaya"));
const Favorit = lazy(() => import("./pages/Favorit"));
const Tentang = lazy(() => import("./pages/TentangKontak").then((m) => ({ default: m.Tentang })));
const Kontak = lazy(() => import("./pages/TentangKontak").then((m) => ({ default: m.Kontak })));
// Panel admin (bagian 14): layout sendiri, tanpa Navbar & Footer toko
const LayoutAdmin = lazy(() => import("./admin/LayoutAdmin"));
const Dasbor = lazy(() => import("./admin/Dasbor"));
const SegeraHadir = lazy(() => import("./admin/SegeraHadir"));
const ProdukDaftar = lazy(() => import("./admin/ProdukDaftar"));
const ProdukForm = lazy(() => import("./admin/ProdukForm"));
const PesananDaftar = lazy(() => import("./admin/PesananDaftar"));
const PesananDetail = lazy(() => import("./admin/PesananDetail"));
const Pelanggan = lazy(() => import("./admin/Pelanggan"));
const PesanKontak = lazy(() => import("./admin/PesanKontak"));
const UlasanDaftar = lazy(() => import("./admin/UlasanDaftar"));
const LookAtur = lazy(() => import("./admin/LookAtur"));
const Pengaturan = lazy(() => import("./admin/Pengaturan"));

// Pindah halaman = mulai dari paling atas (kecuali ada #section, itu diurus Beranda)
function GulirKeAtas() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    // "instant": jangan ikut scroll-behavior smooth dari CSS, halaman baru langsung mulai di atas
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

// Kerangka halaman toko: Navbar di atas, isi halaman, Footer di bawah
function LayoutToko() {
  return (
    <>
      <Navbar />
      {/* Selama halaman dimuat, tampilkan area kosong setinggi layar (latar tetap pasir) */}
      <Suspense fallback={<div style={{ minHeight: "100svh" }} />}>
        <Outlet />
      </Suspense>
      <Footer />
      {/* Pemberitahuan stok (dipicu dari keranjang) */}
      <Pemberitahuan />
      {/* Asisten AISANCE (Gemini lewat Backend): hanya di halaman toko, tidak di admin */}
      <Chatbot />
    </>
  );
}

export default function App() {
  return (
    <>
      <GulirKeAtas />
      <Routes>
        <Route element={<LayoutToko />}>
          <Route path="/" element={<Beranda />} />
          <Route path="/koleksi" element={<HalamanRak />} />
          <Route path="/mix-match" element={<MixMatch />} />
          <Route path="/produk/:id" element={<DetailProduk />} />
          <Route path="/keranjang" element={<Keranjang />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/pesanan-berhasil" element={<PesananBerhasil />} />
          <Route path="/masuk" element={<Masuk />} />
          <Route path="/daftar" element={<Daftar />} />
          <Route path="/lupa-sandi" element={<LupaSandi />} />
          <Route path="/pesanan-saya" element={<PesananSaya />} />
          <Route path="/favorit" element={<Favorit />} />
          <Route path="/tentang" element={<Tentang />} />
          <Route path="/kontak" element={<Kontak />} />
          {/* Alamat lain yang tidak dikenal -> halaman 404 */}
          <Route path="*" element={<TidakDitemukan />} />
        </Route>

        {/* Admin: penjaga rute ada di LayoutAdmin (hanya role "admin") */}
        <Route
          path="/admin"
          element={
            <Suspense fallback={<div style={{ minHeight: "100svh" }} />}>
              <LayoutAdmin />
            </Suspense>
          }
        >
          <Route index element={<Dasbor />} />
          <Route path="produk" element={<ProdukDaftar />} />
          <Route path="produk/baru" element={<ProdukForm />} />
          <Route path="produk/:id" element={<ProdukForm key="ubah" />} />
          <Route path="pesanan" element={<PesananDaftar />} />
          <Route path="pesanan/:nomor" element={<PesananDetail />} />
          <Route path="pelanggan" element={<Pelanggan />} />
          <Route path="pesan" element={<PesanKontak />} />
          <Route path="ulasan" element={<UlasanDaftar />} />
          <Route path="look" element={<LookAtur />} />
          <Route path="pengaturan" element={<Pengaturan />} />
          {/* Alamat admin lain yang tidak dikenal */}
          <Route path="*" element={<SegeraHadir />} />
        </Route>
      </Routes>
    </>
  );
}
