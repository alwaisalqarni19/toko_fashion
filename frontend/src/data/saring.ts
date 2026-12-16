import type { Produk } from "./produk";
import { cocok } from "./cari";

/*
  Aturan filter & urutan halaman Koleksi.
  Semua pilihan disimpan di alamat halaman (query string), mis.
  /koleksi?kategori=rak-pria,rak-tas&harga=500-1000&ukuran=M,42&urut=termurah&q=hoodie
  supaya bisa dibagikan dan tombol Kembali di browser tetap jalan.
*/

export const RENTANG_HARGA = [
  { kunci: "0-500", label: "Di bawah Rp500rb", min: 0, maks: 500_000 },
  { kunci: "500-1000", label: "Rp500rb – 1jt", min: 500_000, maks: 1_000_000 },
  { kunci: "1000-1500", label: "Rp1jt – 1,5jt", min: 1_000_000, maks: 1_500_000 },
  { kunci: "1500-", label: "Di atas Rp1,5jt", min: 1_500_000, maks: Infinity },
] as const;

export const PILIHAN_URUT = [
  { kunci: "terbaru", label: "Terbaru" }, // urutan katalog: barang terbaru dipajang lebih dulu
  { kunci: "termurah", label: "Harga termurah" },
  { kunci: "termahal", label: "Harga termahal" },
  { kunci: "nama", label: "Nama A–Z" },
] as const;
export type Urut = (typeof PILIHAN_URUT)[number]["kunci"];

// Urutan tampil pilihan ukuran: baju dulu, lalu sepatu, lalu lainnya
const URUTAN_UKURAN = ["S", "M", "L", "XL", "40", "41", "42", "43", "44", "45", "46", "Sempit", "Sedang", "Lebar", "Satu ukuran"];
export function urutkanUkuran(daftar: string[]): string[] {
  return [...daftar].sort((a, b) => {
    const ia = URUTAN_UKURAN.indexOf(a), ib = URUTAN_UKURAN.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}

export type Saringan = {
  q: string;
  kategori: string[]; // id rak
  harga: string; // kunci RENTANG_HARGA, "" = semua
  ukuran: string[];
  urut: Urut;
};

// Baca pilihan dari query string
export function bacaSaringan(sp: URLSearchParams): Saringan {
  const daftar = (k: string) => (sp.get(k) || "").split(",").map((x) => x.trim()).filter(Boolean);
  const urut = sp.get("urut") as Urut;
  return {
    q: sp.get("q") || "",
    kategori: daftar("kategori"),
    harga: RENTANG_HARGA.some((r) => r.kunci === sp.get("harga")) ? sp.get("harga")! : "",
    ukuran: daftar("ukuran"),
    urut: PILIHAN_URUT.some((u) => u.kunci === urut) ? urut : "terbaru",
  };
}

// Tulis pilihan ke query string (yang kosong/bawaan tidak ditulis supaya alamat tetap pendek)
export function tulisSaringan(s: Saringan): URLSearchParams {
  const sp = new URLSearchParams();
  if (s.q.trim()) sp.set("q", s.q.trim());
  if (s.kategori.length) sp.set("kategori", s.kategori.join(","));
  if (s.harga) sp.set("harga", s.harga);
  if (s.ukuran.length) sp.set("ukuran", s.ukuran.join(","));
  if (s.urut !== "terbaru") sp.set("urut", s.urut);
  return sp;
}

// Berapa filter yang aktif (untuk lencana tombol "Filter" di HP); urutan tidak dihitung
export function jumlahAktif(s: Saringan): number {
  return (s.q.trim() ? 1 : 0) + s.kategori.length + (s.harga ? 1 : 0) + s.ukuran.length;
}

// Saring satu daftar produk (kategori dicek terpisah per rak di halaman Koleksi)
export function saringProduk(daftar: Produk[], s: Saringan): Produk[] {
  const rentang = RENTANG_HARGA.find((r) => r.kunci === s.harga);
  const hasil = daftar.filter(
    (p) =>
      (!s.q.trim() || cocok(p, s.q)) &&
      (!rentang || (p.harga >= rentang.min && p.harga < rentang.maks)) &&
      (s.ukuran.length === 0 || p.ukuran.some((u) => s.ukuran.includes(u)))
  );
  if (s.urut === "termurah") hasil.sort((a, b) => a.harga - b.harga);
  else if (s.urut === "termahal") hasil.sort((a, b) => b.harga - a.harga);
  else if (s.urut === "nama") hasil.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  return hasil;
}
