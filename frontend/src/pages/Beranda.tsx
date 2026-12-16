import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { scrollKeSection } from "../animations/scroll";
import Hero from "../sections/Hero";
import GantunganWanita from "../sections/GantunganWanita";
import IntroPria from "../sections/IntroPria";
import GantunganPria from "../sections/GantunganPria";
import RelStreetwear from "../sections/RelStreetwear";
import Sepatu from "../sections/Sepatu";
import RelTas from "../sections/RelTas";
import PemisahSection from "../components/PemisahSection";
import Cerita from "../komponen/cerita/Cerita";
import { useJudul } from "../hooks/useJudul";

// Section Kacamata dimuat terpisah supaya berkas JavaScript utama tetap di bawah 500 kB.
// Selama dimuat, penampung ber-id "kacamata" menjaga tinggi halaman & tujuan scroll menu.
const Kacamata = lazy(() => import("../sections/Kacamata"));
// Rating Tertinggi juga dimuat terpisah (alasan yang sama)
const RatingTertinggi = lazy(() => import("../sections/RatingTertinggi"));

// Beranda menyusun section secara berurutan.
// Section baru cukup dibuat di src/sections/ lalu ditambahkan di sini.
export default function Beranda() {
  useJudul(); // judul tab: brand + slogan
  const lokasi = useLocation();

  // Rating Tertinggi: hanya dirender kalau ada produk yang memenuhi syarat (minimal 2 ulasan).
  // Datanya dimuat di dalam section itu sendiri (berkas terpisah); di sini cukup tahu ada / tidak,
  // supaya penomoran pemisah ikut menyesuaikan: ada = 9 section, tidak ada = 8.
  const [adaRating, setAdaRating] = useState(false);
  const total = adaRating ? 9 : 8;

  // Kalau datang dari halaman lain lewat /#wanita, scroll ke section tersebut
  useEffect(() => {
    if (lokasi.hash) scrollKeSection(lokasi.hash.slice(1));
  }, [lokasi.hash]);

  return (
    <main>
      <Hero />
      {/* Pembungkus semua section produk (Koleksi lengkap per rak ada di halaman /koleksi).
          PemisahSection = pita transisi scroll sebelum tiap kelompok section baru. */}
      <div id="koleksi">
        <PemisahSection nomor={2} total={total} nama="Wanita" kalimat="dari pagi sampai malam" />
        <GantunganWanita />
        <PemisahSection nomor={3} total={total} nama="Pria" kalimat="rapi tanpa banyak usaha" />
        <IntroPria />
        <GantunganPria />
        <PemisahSection nomor={4} total={total} nama="Streetwear" kalimat="tebal, longgar, awet" />
        <RelStreetwear />
        <PemisahSection nomor={5} total={total} nama="Sepatu" kalimat="langkah yang pas" />
        <Sepatu />
        <PemisahSection nomor={6} total={total} nama="Tas" kalimat="teman bawa barang" />
        <RelTas />
        <PemisahSection nomor={7} total={total} nama="Kacamata" kalimat="bingkai buat tiap gaya" />
        <Suspense fallback={<section id="kacamata" style={{ minHeight: "100svh" }} aria-busy="true" />}>
          <Kacamata />
        </Suspense>
      </div>
      {/* Setelah semua koleksi: produk dengan rating tertinggi (dari ulasan pembeli) */}
      <Suspense fallback={null}>
        <RatingTertinggi nomor={8} total={total} onAda={setAdaRating} />
      </Suspense>
      {/* Paling akhir: Cerita (video ala story Instagram), sebelum Footer */}
      <PemisahSection nomor={total} total={total} nama="Cerita" kalimat="video singkat dari kami" />
      <Cerita />
    </main>
  );
}
