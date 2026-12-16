// Sembilan "look" (gaya) yang berdiri melingkar di Hero, beserta baju yang dipakai.
// `kaki` = seberapa jauh gambar digeser ke bawah (pecahan tinggi gambar)
// supaya telapak kaki model pas di garis cincin. Nilai dari referensi zip 1.
// Harga masih placeholder.
import model01 from "../assets/img/hero/model-01.webp";
import model02 from "../assets/img/hero/model-02.webp";
import model03 from "../assets/img/hero/model-03.webp";
import model04 from "../assets/img/hero/model-04.webp";
import model05 from "../assets/img/hero/model-05.webp";
import model06 from "../assets/img/hero/model-06.webp";
import model07 from "../assets/img/hero/model-07.webp";
import model08 from "../assets/img/hero/model-08.webp";
import model09 from "../assets/img/hero/model-09.webp";

// Semua foto baju (baju-01-1.webp ... baju-09-3.webp) dimuat sekaligus
const fotoBaju = import.meta.glob("../assets/img/hero/baju/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

function foto(look: number, urutan: number): string {
  const nama = `baju-${String(look).padStart(2, "0")}-${urutan}.webp`;
  return fotoBaju[`../assets/img/hero/baju/${nama}`];
}

const UKURAN_BAJU = ["S", "M", "L", "XL"];
const UKURAN_SEPATU = ["40", "41", "42", "43", "44", "45"];
const SATU_UKURAN = ["Satu ukuran"];

export type BajuLook = {
  id: string;
  nama: string;
  jenis: string;
  harga: number; // rupiah
  ukuran: string[];
  gambar: string;
  titik: [number, number]; // posisi titik di badan model: [kiri %, atas %]
};

export type LookHero = {
  nama: string;
  gambar: string;
  kaki: number;
  baju: BajuLook[];
};

// Fungsi bantu supaya daftar di bawah tetap pendek
function baju(
  look: number, urutan: number, nama: string, jenis: string,
  harga: number, ukuran: string[], titik: [number, number]
): BajuLook {
  return { id: `look${look}-${urutan}`, nama, jenis, harga, ukuran, gambar: foto(look, urutan), titik };
}

export const LOOK_HERO: LookHero[] = [
  {
    nama: "Lagi di Luar", gambar: model01, kaki: 0.0501,
    baju: [
      baju(1, 1, "Tank Top Rib", "Atasan", 359000, UKURAN_BAJU, [52, 44]),
      baju(1, 2, "Kemeja Garis Oversize", "Atasan", 739000, UKURAN_BAJU, [80, 40]),
      baju(1, 3, "Ikat Pinggang Anyam", "Aksesori", 319000, SATU_UKURAN, [44, 57]),
    ],
  },
  {
    nama: "Sinyal Lemah", gambar: model02, kaki: 0.0501,
    baju: [
      baju(2, 1, "Jaket Trucker Korduroi", "Luaran", 1419000, UKURAN_BAJU, [76, 45]),
      baju(2, 2, "Celana Pendek Lipit", "Bawahan", 639000, UKURAN_BAJU, [54, 68]),
      baju(2, 3, "Mokasin Suede", "Sepatu", 1179000, UKURAN_SEPATU, [45, 87]),
    ],
  },
  {
    nama: "Jalan Santai", gambar: model03, kaki: 0.0656,
    baju: [
      baju(3, 1, "Jaket Fleece Zip", "Atasan", 919000, UKURAN_BAJU, [66, 47]),
      baju(3, 2, "Celana Pendek Hiking", "Bawahan", 579000, UKURAN_BAJU, [51, 64]),
      baju(3, 3, "Sneakers Mesh", "Sepatu", 1239000, UKURAN_SEPATU, [48, 87]),
    ],
  },
  {
    nama: "Lowbat", gambar: model04, kaki: 0.0582,
    baju: [
      baju(4, 1, "Jaket Anorak Kuning", "Luaran", 1279000, UKURAN_BAJU, [76, 47]),
      baju(4, 2, "Jogger Fleece", "Bawahan", 719000, UKURAN_BAJU, [43, 70]),
      baju(4, 3, "Sandal Tebal", "Sepatu", 839000, UKURAN_SEPATU, [54, 88]),
    ],
  },
  {
    nama: "Belum Dibalas", gambar: model05, kaki: 0.065,
    baju: [
      baju(5, 1, "Turtleneck Rajut Navy", "Atasan", 1179000, UKURAN_BAJU, [72, 41]),
      baju(5, 2, "Celana Wol", "Bawahan", 1059000, UKURAN_BAJU, [51, 68]),
      baju(5, 3, "Sepatu Mary Jane Kulit", "Sepatu", 1339000, UKURAN_SEPATU, [45, 89]),
    ],
  },
  {
    nama: "Analog", gambar: model06, kaki: 0.047,
    baju: [
      baju(6, 1, "Blazer Korduroi", "Luaran", 1559000, UKURAN_BAJU, [75, 45]),
      baju(6, 2, "Jeans Slim Hitam", "Bawahan", 979000, UKURAN_BAJU, [51, 70]),
      baju(6, 3, "Desert Boots", "Sepatu", 1459000, UKURAN_SEPATU, [46, 88]),
    ],
  },
  {
    nama: "Putar Ulang", gambar: model07, kaki: 0.0377,
    baju: [
      baju(7, 1, "Hoodie Hitam Washed", "Atasan", 859000, UKURAN_BAJU, [69, 43]),
      baju(7, 2, "Celana Carpenter", "Bawahan", 939000, UKURAN_BAJU, [51, 72]),
      baju(7, 3, "Sneakers Retro", "Sepatu", 1159000, UKURAN_SEPATU, [56, 92]),
    ],
  },
  {
    nama: "Lagi Cuti", gambar: model08, kaki: 0.0891,
    baju: [
      baju(8, 1, "Kemeja Linen", "Atasan", 759000, UKURAN_BAJU, [65, 47]),
      baju(8, 2, "Celana Bermuda Lipit", "Bawahan", 679000, UKURAN_BAJU, [43, 68]),
      baju(8, 3, "Sandal Kulit", "Sepatu", 619000, UKURAN_SEPATU, [60, 86]),
    ],
  },
  {
    nama: "Peta Kertas", gambar: model09, kaki: 0.0588,
    baju: [
      baju(9, 1, "Kaus Rugby", "Atasan", 879000, UKURAN_BAJU, [66, 41]),
      baju(9, 2, "Celana Khaki", "Bawahan", 839000, UKURAN_BAJU, [48, 72]),
      baju(9, 3, "Sneakers Suede", "Sepatu", 1219000, UKURAN_SEPATU, [56, 88]),
    ],
  },
];
