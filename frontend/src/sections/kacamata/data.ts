import { PRODUK_KACAMATA } from "../../data/produk";
import type { Produk } from "../../data/produk";

/*
  Data section Kacamata: 6 look (foto model lokal) x 3 produk.
  Produk diambil dari PRODUK_KACAMATA (data/produk.ts); harga & stok yang berlaku tetap dari katalog.
  Posisi pin dalam persen terhadap foto model (sama dengan referensi, pin 1 digeser ke kacamata).
*/
const foto = import.meta.glob("../../assets/img/kacamata/model/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const model = (nama: string, lebar: 640 | 1080) => foto[`../../assets/img/kacamata/model/${nama}-${lebar}.webp`];

export type LookKacamata = {
  nama: string;
  deskripsi: string;
  foto640: string;
  foto1080: string;
  produk: Produk[];
};

// Posisi pin 1–3 di atas foto model: [kiri %, atas %]
export const POSISI_PIN: [number, number][] = [
  [50, 9.5],
  [50, 40],
  [48, 72],
];

function look(no: number, berkas: string, nama: string, deskripsi: string): LookKacamata {
  const awal = (no - 1) * 3;
  return {
    nama,
    deskripsi,
    foto640: model(`model-${no}-${berkas}`, 640),
    foto1080: model(`model-${no}-${berkas}`, 1080),
    produk: PRODUK_KACAMATA.slice(awal, awal + 3),
  };
}

export const LOOK_KACAMATA: LookKacamata[] = [
  look(1, "sore-lila", "Sore Lila", "Rajutan lila dan bingkai kotak berlensa warna."),
  look(2, "galeri-hitam", "Galeri Hitam", "Kemeja putih bersih dengan cat-eye hitam."),
  look(3, "abu-lembut", "Abu Lembut", "Hoodie abu dan bingkai kawat bulat yang tipis."),
  look(4, "kantor-lavender", "Kantor Lavender", "Kemeja lavender dan bingkai oval warna emas."),
  look(5, "shift-malam", "Shift Malam", "Abu tua dari atas sampai bawah, lensa persegi gelap."),
  look(6, "rajut-awan", "Rajut Awan", "Kardigan rajut tebal dan bingkai bulat bening."),
];
