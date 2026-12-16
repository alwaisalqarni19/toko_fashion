import type { Produk } from "./produk";
import { semuaProduk, NAMA_KATEGORI } from "./semuaProduk";

/*
  Logika pencarian bersama. Dipakai oleh:
  - kotak cari di Navbar (seluruh toko) dan filter "q" di halaman Koleksi
  - kotak cari bawaan rel gantungan (zip 2), supaya hasilnya selaras dan tidak ada dua aturan berbeda
  Cocok bila SEMUA kata yang diketik ada di nama atau kategori produk (huruf besar/kecil diabaikan).
*/

// Ejaan yang sering tertukar disamakan dulu (mis. "kaos" dan "kaus")
const EJAAN: [RegExp, string][] = [
  [/\bkaos\b/g, "kaus"],
  [/\bsneaker\b/g, "sneakers"],
  [/\bsepatu kets\b/g, "sneakers"],
];

export function normalisasi(teks: string): string {
  let t = teks
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // buang tanda aksen
    .replace(/[^a-z0-9\s]/g, " ");
  for (const [pola, ganti] of EJAAN) t = t.replace(pola, ganti);
  return t.replace(/\s+/g, " ").trim();
}

// Teks yang dicari untuk satu produk: nama + nama kategori
function teksProduk(p: Produk): string {
  return normalisasi(`${p.nama} ${NAMA_KATEGORI[p.kategori]}`);
}

export function cocok(p: Produk, kueri: string): boolean {
  const kata = normalisasi(kueri).split(" ").filter(Boolean);
  if (kata.length === 0) return true;
  const teks = teksProduk(p);
  return kata.every((k) => teks.includes(k));
}

// Nilai urutan: nama berawalan kata yang diketik paling atas, lalu cocok di nama, lalu cocok di kategori
function skor(p: Produk, kueri: string): number {
  const q = normalisasi(kueri);
  const nama = normalisasi(p.nama);
  if (nama.startsWith(q)) return 0;
  if (nama.includes(q)) return 1;
  if (nama.split(" ").some((k) => k.startsWith(q.split(" ")[0]))) return 2;
  return 3;
}

// Cari di seluruh toko. Nama kembar (barang sama di dua section) cukup tampil sekali.
export function cariDiToko(kueri: string): Produk[] {
  if (!normalisasi(kueri)) return [];
  const terlihat = new Set<string>();
  return semuaProduk().filter((p) => cocok(p, kueri))
    .sort((a, b) => skor(a, kueri) - skor(b, kueri))
    .filter((p) => {
      const kunci = normalisasi(p.nama);
      if (terlihat.has(kunci)) return false;
      terlihat.add(kunci);
      return true;
    });
}

// Contoh kata untuk panel cari yang masih kosong
export const SARAN_CARI = ["hoodie", "sneakers", "blazer", "tas", "kaus", "gaun"];
