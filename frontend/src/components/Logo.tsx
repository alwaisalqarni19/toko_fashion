import { NAMA_TOKO } from "../data/toko";

/*
  Logo AISANCE dari public/logo/ (SVG lokal, huruf sudah berupa path; lihat desain/logo/PANDUAN-LOGO.md).
  - jenis "horizontal": ikon kiri + nama kanan (Navbar, kop admin)
  - jenis "utama"     : bertumpuk, ikon di atas nama (Footer, halaman judul)
  - jenis "ikon"      : monogram saja (sidebar admin)
  - warna "mocha" untuk latar terang, "sand" untuk latar gelap.
  Teks alternatif selalu NAMA_TOKO, jadi nama brand tetap dari src/data/toko.ts.
*/
type Jenis = "horizontal" | "utama" | "ikon";
type Warna = "mocha" | "sand";

// Ukuran asli (viewBox) tiap jenis, supaya browser menyiapkan ruang sebelum gambar dimuat
const UKURAN: Record<Jenis, [number, number]> = {
  horizontal: [503, 100],
  utama: [640, 520],
  ikon: [200, 200],
};

export function urlLogo(jenis: Jenis, warna: Warna) {
  return jenis === "ikon" ? `/logo/ikon-${warna}.svg` : `/logo/logo-${jenis}-${warna}.svg`;
}

type Props = {
  jenis: Jenis;
  warna: Warna;
  className?: string;
  hiasan?: boolean; // true = tanpa alt (mis. nama sudah tertulis di sebelahnya)
};

export default function Logo({ jenis, warna, className, hiasan = false }: Props) {
  const [w, h] = UKURAN[jenis];
  return (
    <img
      src={urlLogo(jenis, warna)}
      alt={hiasan ? "" : NAMA_TOKO}
      width={w}
      height={h}
      className={className}
      decoding="async"
      draggable={false}
    />
  );
}
