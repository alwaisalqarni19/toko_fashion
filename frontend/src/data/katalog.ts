import { useSyncExternalStore } from "react";
import seed from "./seed-produk.json";

/*
  katalog.ts — SATU sumber data produk untuk toko DAN panel admin (mode tiruan, bagian 14.4).
  - Pemakaian pertama: 88 produk dari seed-produk.json disalin ke localStorage
    (70 produk awal sama dengan catatan-tim, ditambah 18 produk kacamata).
  - Admin mengubah katalog -> toko ikut berubah (Koleksi, pencarian, Detail, keranjang, stok).
  - Section Beranda yang beranimasi tetap memakai data tampilannya sendiri (posisi, potongan foto),
    tetapi stok & harga di keranjang tetap diambil dari katalog ini.
  - Foto produk bawaan disimpan sebagai PATH (mis. "tas/tas-cokelat-depan.webp") lalu diubah ke URL
    saat dibaca, supaya tidak rusak setelah build ulang. Foto unggahan admin disimpan sebagai data URL.
  Nanti diganti GET /produk (publik) dan /admin/produk (admin) sesuai kontrak-api.md.
*/

export type Rak = "lookbook" | "wanita" | "pria" | "streetwear" | "sepatu" | "tas" | "kacamata";
export type Kategori = "wanita" | "pria" | "sepatu" | "tas" | "kacamata";
export type UkuranStok = { ukuran: string; stok: number };

// Bentuk tersimpan (mengikuti objek Produk di kontrak-api.md + aktif)
export type ProdukKatalog = {
  id: string;
  nama: string;
  kategori: Kategori;
  rak: Rak;
  jenis: string;
  harga: number;
  deskripsi: string;
  gambar: string; // path aset lokal ATAU data URL (unggahan admin)
  urutan: number;
  aktif: boolean;
  ukuran: UkuranStok[];
  dibuatAdmin?: boolean; // true = ditambahkan lewat panel admin
};

export const URUTAN_UKURAN = ["S", "M", "L", "XL", "40", "41", "42", "43", "44", "45", "46", "Sempit", "Sedang", "Lebar", "Satu ukuran"];
export const NAMA_RAK: Record<Rak, string> = {
  lookbook: "Lookbook", wanita: "Wanita", pria: "Pria", streetwear: "Streetwear", sepatu: "Sepatu", tas: "Tas", kacamata: "Kacamata",
};

// ---------- Path foto -> URL ----------
const ASET = import.meta.glob("../assets/img/**/*.{webp,png,jpg}", { eager: true, import: "default" }) as Record<string, string>;
export function urlGambar(gambar: string): string {
  if (!gambar || gambar.startsWith("data:") || gambar.startsWith("http") || gambar.startsWith("/")) return gambar;
  return ASET[`../assets/img/${gambar}`] ?? "";
}

// ---------- Alamat Server Backend ----------
// Saat npm run dev (DEV), gunakan "" agar lewat proxy "/api" di vite.config.ts.
// Saat build produksi, gunakan VITE_API_URL.
export const API_URL = import.meta.env.DEV
  ? ""
  : ((import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:3000").replace(/\/+$/, "");

// ---------- Simpan / muat ----------
const KUNCI = "katalog-produk";
// Versi seed. Naik saat seed mendapat produk baru, supaya katalog lama di localStorage ikut dilengkapi.
// Versi 2 = tambah 18 produk kacamata (section Kacamata di Beranda).
const KUNCI_VERSI = "katalog-seed-versi";
const VERSI_SEED = 2;
let cache: ProdukKatalog[] | null = null;
let versi = 0;
const pendengar = new Set<() => void>();

function dariSeed(): ProdukKatalog[] {
  return (seed.produk as Omit<ProdukKatalog, "urutan" | "aktif">[]).map((p, i) => ({
    ...p,
    urutan: (i + 1) * 10, // urutan bawaan = urutan di seed, berjarak 10 supaya mudah disisipi
    aktif: true,
  }));
}

function muat(): ProdukKatalog[] {
  if (cache) return cache;
  try {
    const t = localStorage.getItem(KUNCI);
    cache = t ? (JSON.parse(t) as ProdukKatalog[]) : null;
  } catch {
    cache = null;
  }
  if (!cache) {
    cache = dariSeed();
    tulisKe(cache);
  } else {
    cache = lengkapiSeed(cache);
  }
  try {
    localStorage.setItem(KUNCI_VERSI, String(VERSI_SEED));
  } catch {
    /* abaikan: penyimpanan penuh */
  }
  return cache;
}

/** Tarik daftar produk aktif terbaru dari Backend Express + Supabase */
export async function muatKatalogDariServer(): Promise<ProdukKatalog[]> {
  try {
    const res = await fetch(`${API_URL}/api/produk`, {
      headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = (await res.json()) as { success?: boolean; data?: ProdukKatalog[] };
    if (Array.isArray(json.data)) {
      cache = json.data;
      try {
        tulisKe(json.data);
      } catch {
        // Abaikan jika localStorage penuh, cache di memori tetap jalan
      }
      versi++;
      pendengar.forEach((f) => f());
      return json.data;
    }
  } catch (err) {
    console.warn("[AISANCE] Gagal memuat katalog dari Backend, memakai data cadangan:", err);
  }
  return muat();
}

// Jalankan otomatis 1x begitu halaman web dibuka di browser
if (typeof window !== "undefined") {
  void muatKatalogDariServer();
}

// Katalog lama (dibuat sebelum versi 2) belum punya produk kacamata: tambahkan dari seed.
// Hanya sekali; kalau admin nanti menghapus produk kacamata, produk itu tidak muncul lagi.
function lengkapiSeed(daftar: ProdukKatalog[]): ProdukKatalog[] {
  let versiLama = 1;
  try {
    versiLama = Number(localStorage.getItem(KUNCI_VERSI) || 1);
  } catch {
    /* abaikan */
  }
  if (versiLama >= 2) return daftar;
  const ada = new Set(daftar.map((p) => p.id));
  const baru = dariSeed().filter((p) => p.rak === "kacamata" && !ada.has(p.id));
  if (!baru.length) return daftar;
  const hasil = [...daftar, ...baru];
  try {
    tulisKe(hasil);
  } catch {
    /* penyimpanan penuh: tetap dipakai di memori */
  }
  return hasil;
}

function tulisKe(daftar: ProdukKatalog[]) {
  localStorage.setItem(KUNCI, JSON.stringify(daftar)); // boleh melempar galat (penyimpanan penuh) -> ditangani pemanggil
}

/** Simpan seluruh katalog. Melempar Error berbahasa Indonesia kalau penyimpanan browser penuh. */
export function simpanKatalog(daftar: ProdukKatalog[]) {
  try {
    tulisKe(daftar);
  } catch {
    throw new Error("Penyimpanan browser penuh. Coba pakai foto yang lebih kecil atau hapus produk yang tidak dipakai.");
  }
  cache = daftar;
  versi++;
  pendengar.forEach((f) => f());
}

// Tab lain mengubah katalog -> muat ulang
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KUNCI) return;
    cache = null;
    versi++;
    pendengar.forEach((f) => f());
  });
}

/** Hook: komponen digambar ulang setiap katalog berubah. */
export function useVersiKatalog() {
  return useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => versi
  );
}

// ---------- Baca ----------
export const semuaKatalog = (): ProdukKatalog[] => muat();
export const cariKatalog = (id: string | undefined) => muat().find((p) => p.id === id);

// Stok satu ukuran (0 bila produk/ukuran tidak ada atau produk nonaktif)
export function stokUkuran(id: string, ukuran: string): number {
  const p = cariKatalog(id);
  if (!p || !p.aktif) return 0;
  return p.ukuran.find((u) => u.ukuran === ukuran)?.stok ?? 0;
}

// Total stok semua ukuran (0 = stok habis)
export function stokTotal(p: { id: string }): number {
  const k = cariKatalog(p.id);
  return k && k.aktif ? k.ukuran.reduce((n, u) => n + u.stok, 0) : 0;
}

// Ubah stok beberapa ukuran sekaligus (dipakai juga saat pesanan dibatalkan di tahap 3)
export function ubahStok(id: string, perubahan: Record<string, number>, mode: "set" | "tambah" = "set") {
  const daftar = muat().map((p) =>
    p.id !== id
      ? p
      : {
          ...p,
          ukuran: p.ukuran.map((u) =>
            u.ukuran in perubahan ? { ...u, stok: Math.max(0, mode === "set" ? perubahan[u.ukuran] : u.stok + perubahan[u.ukuran]) } : u
          ),
        }
  );
  simpanKatalog(daftar);
}
