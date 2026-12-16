// Data section Intro Pria (port zip 3 "runway"): 6 look, masing-masing 3 item.
// Foto model & foto produk dari referensi zip 3 (disimpan lokal). Nama produk dibuat ulang tanpa merek.
// Isi tiap look & posisi titik mengikuti zip 3. Harga placeholder, akan diganti pemilik.
import type { Produk } from "./produk";

// Semua foto di folder pria dimuat sekaligus
const foto = import.meta.glob("../assets/img/pria/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const gambar = (nama: string) => foto[`../assets/img/pria/${nama}.webp`];

const UKURAN_BAJU = ["S", "M", "L", "XL"];
const UKURAN_SEPATU = ["40", "41", "42", "43", "44", "45", "46"];

export type ProdukPria = Produk & {
  jenis: string; // baris kecil di atas nama, mis. "Atasan"
};

function p(id: string, nama: string, jenis: string, harga: number, deskripsi: string): ProdukPria {
  return {
    id: "p-" + id, nama, kategori: "pria", harga, gambar: gambar("produk-" + id),
    ukuran: jenis === "Sepatu" ? UKURAN_SEPATU : UKURAN_BAJU, deskripsi, jenis,
  };
}

// 8 produk unik (satu produk bisa muncul di beberapa look), sama seperti zip 3
export const PRODUK_PRIA: Record<string, ProdukPria> = {
  "sneakers-krem": p("sneakers-krem", "Sneakers Low Krem", "Sepatu", 1490000, "Sneakers low-top warna krem, aksen cokelat dan pink."),
  "sneakers-kulit-putih": p("sneakers-kulit-putih", "Sneakers Kulit Putih", "Sepatu", 1490000, "Sneakers kulit putih dengan kerah hitam dan aksen merah."),
  "sneakers-hitam": p("sneakers-hitam", "Sneakers Hitam Low", "Sepatu", 1490000, "Sneakers hitam low-top, sol putih."),
  "kaus-hitam-reign": p("kaus-hitam-reign", "Kaus Hitam Reign", "Atasan", 349000, "Kaus jersey hitam, kerah rib pink, sablon 'Reign'."),
  "sweatshirt-krem": p("sweatshirt-krem", "Sweatshirt Krem", "Atasan", 549000, "Sweatshirt crewneck warna krem, sablon kecil di dada."),
  "hoodie-hijau-varsity": p("hoodie-hijau-varsity", "Hoodie Hijau Varsity", "Atasan", 649000, "Hoodie hijau botol dengan tulisan varsity krem."),
  "hoodie-abu-grafis": p("hoodie-abu-grafis", "Hoodie Abu Grafis", "Atasan", 649000, "Hoodie abu dengan sablon tulisan besar."),
  "hoodie-hitam-bintang": p("hoodie-hitam-bintang", "Hoodie Hitam Bintang", "Atasan", 649000, "Hoodie hitam dengan grafis bintang abu."),
};

export type LookPria = {
  nama: string;
  gambar: string; // foto model (latar transparan)
  kaki: number; // ruang kosong di bawah telapak kaki (pecahan tinggi foto), supaya kaki pas di lantai
  item: string[]; // kunci PRODUK_PRIA, urutan = nomor titik 1-3
  titik: [number, number][]; // posisi titik di badan model: [kiri %, atas %] (dari zip 3)
  baru?: number[]; // nomor item yang diberi label "Baru"
};

const TITIK: [number, number][] = [[50, 28], [48, 58], [45, 88]];

export const LOOK_PRIA: LookPria[] = [
  { nama: "Jalan Kota", gambar: gambar("foto-look-1"), kaki: 0.0083, item: ["sneakers-krem", "kaus-hitam-reign", "sweatshirt-krem"], titik: [[47, 27], [48, 58], [45, 96]] },
  { nama: "Malam Galeri", gambar: gambar("foto-look-2"), kaki: 0.0115, item: ["sneakers-kulit-putih", "hoodie-hitam-bintang", "kaus-hitam-reign"], titik: TITIK, baru: [2] },
  { nama: "Akhir Pekan", gambar: gambar("foto-look-3"), kaki: 0.0104, item: ["hoodie-hijau-varsity", "sneakers-kulit-putih", "kaus-hitam-reign"], titik: TITIK, baru: [2] },
  { nama: "Hari Studio", gambar: gambar("foto-look-4"), kaki: 0.0057, item: ["hoodie-hitam-bintang", "sneakers-krem", "kaus-hitam-reign"], titik: TITIK },
  { nama: "Kopi Sore", gambar: gambar("foto-look-5"), kaki: 0.0099, item: ["sweatshirt-krem", "sneakers-kulit-putih", "kaus-hitam-reign"], titik: TITIK },
  { nama: "Abu Santai", gambar: gambar("foto-look-6"), kaki: 0.0109, item: ["hoodie-abu-grafis", "sneakers-hitam", "kaus-hitam-reign"], titik: TITIK },
];
