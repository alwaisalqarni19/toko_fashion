import type { Produk } from "../data/produk";
import { stokUkuran } from "../data/produk";
import { semuaProduk } from "../data/semuaProduk";
import { statusBayar, type RiwayatStatus, type StatusBayar } from "../data/pesanan";
import { bacaToken } from "../context/AkunContext";
import { bacaLook, tulisLook, lookBawaan, muatLookDariServer, type JenisLook, type LookTersimpan } from "../data/look";
import { tulisPengaturan, AMBANG_BAWAAN, type Pengaturan } from "../data/pengaturan";
import { panggil } from "./api";
import type { PesanKontak } from "../data/kontak";
import {
  API_URL, muatKatalogDariServer, urlGambar, URUTAN_UKURAN, NAMA_RAK,
  type ProdukKatalog, type UkuranStok, type Rak, type Kategori,
} from "../data/katalog";

/*
  adminApi — SATU-SATUNYA pintu data untuk panel admin, tersambung ke Backend (Express + Supabase). Semua rute /api/admin butuh login admin.
  Nama fungsi mengikuti endpoint admin di catatan-tim/kontrak-api.md (awalan /api/admin):
    ambilDasbor()            ->  dihitung dari GET /api/admin/pesanan
    ambilProdukAdmin()       ->  GET    /api/admin/produk
    tambahProduk(data)       ->  POST   /api/admin/produk
    ubahProduk(id, data)     ->  PUT    /api/admin/produk/{id}
    aturStok(id, stok)       ->  PUT    /api/admin/produk/{id}/stok
    hapusProduk(id)          ->  DELETE /api/admin/produk/{id}
    unggahGambar(file)       ->  POST   /api/admin/unggah-gambar
    ambilPesananAdmin(saring)->  GET    /api/admin/pesanan?status=&q=
    ambilPesanan(nomor)      ->  GET    /api/pesanan/{nomor}
    ubahStatusPesanan(n, s)  ->  PUT    /api/admin/pesanan/{nomor}/status
    ambilPelanggan()         ->  GET    /api/admin/pelanggan
    ambilPesanKontak()       ->  GET    /api/admin/pesan-kontak
    tandaiPesanKontak(id, b) ->  PUT    /api/admin/pesan-kontak/{id}
    hapusPesanKontak(id)     ->  DELETE /api/admin/pesan-kontak/{id}   (USULAN: belum ada di kontrak v1)
    ambilLook(jenis)         ->  GET    /api/look?jenis=hero|pria
    ubahLook(jenis, n, ids)  ->  PUT    /api/admin/look/{id}           (USULAN: belum ada di kontrak v1)
    ambilPengaturan() / simpanPengaturan()  -> GET/PUT /api/admin/pengaturan
  Dasbor dihitung di browser dari daftar pesanan asli (GET /api/admin/pesanan).
  Semua fungsi async supaya pemanggilnya sudah siap untuk jaringan.
*/

// ---------- Tipe (mengikuti bentuk JSON di kontrak) ----------
export type StatusPesanan = "diproses" | "dikirim" | "selesai" | "batal";

export type ItemPesanan = { id: string; nama: string; harga: number; ukuran: string; jumlah: number; gambar: string };
export type PesananAdmin = {
  nomor: string;
  nama: string;
  alamat: string;
  hp: string;
  lat?: number; // titik antar dari peta (opsional)
  lng?: number;
  metode: string;
  status: StatusPesanan;
  total: number;
  tanggal: string; // ISO
  items: ItemPesanan[];
  email?: string | null; // akun pemesan; null = tamu
  riwayat?: RiwayatStatus[]; // kapan status berubah
 
  status_bayar?: StatusBayar; // pembayaran online (layanan/pembayaranApi.ts); kosong = "manual"
};

// Omzet hanya dari pesanan yang tidak batal DAN sudah dibayar (lunas) atau dibayar manual
const masukOmzet = (p: PesananAdmin) => p.status !== "batal" && ["lunas", "manual"].includes(statusBayar(p));

export type Rentang = "7h" | "30h" | "3b" | "1t";
export const PILIHAN_RENTANG: { kunci: Rentang; label: string }[] = [
  { kunci: "7h", label: "7 hari" },
  { kunci: "30h", label: "30 hari" },
  { kunci: "3b", label: "3 bulan" },
  { kunci: "1t", label: "1 tahun" },
];

export type TitikGrafik = { label: string; tanggal: string; nilai: number };
export type Dasbor = {
  penjualan: { titik: TitikGrafik[]; total: number; persen: number | null };
  omzetBulanIni: number;
  persenOmzet: number | null; // dibanding bulan lalu
  pesananBulanIni: number;
  perhatian: { ukuranMenipis: number; produkHabis: number; belumDiproses: number; pesanBelumDibaca: number; ambang: number };
  pesananPerBulan: { label: string; jumlah: number; berjalan: boolean }[];
  pesananTerbaru: PesananAdmin[];
  terlaris: { produk: Produk; terjual: number; omzet: number }[];
};

// ---------- Penyimpanan ----------
const KUNCI_CONTOH = "admin-pesanan-contoh";

function baca<T>(kunci: string, cadangan: T): T {
  try {
    const t = localStorage.getItem(kunci);
    return t ? (JSON.parse(t) as T) : cadangan;
  } catch {
    return cadangan;
  }
}
function tulis(kunci: string, nilai: unknown) {
  try {
    localStorage.setItem(kunci, JSON.stringify(nilai));
  } catch {
    // penyimpanan penuh/diblokir: data contoh dibuat ulang di pemuatan berikutnya
  }
}

// Ambang "stok menipis" dari halaman Pengaturan (bawaan 5). Nilai asli dimuat dari server (ambilPengaturan).
let ambangCache = AMBANG_BAWAAN;
export function ambangStok(): number {
  return ambangCache;
}

const HARI = 24 * 60 * 60 * 1000;

// ---------- Pesanan asli dari server (disimpan di memori selama halaman admin terbuka) ----------
let cachePesananAdmin: PesananAdmin[] = [];
let cacheTamu = { jumlahPesanan: 0, totalBelanja: 0 };
let cachePesanBelumDibaca = 0;

/** GET /api/admin/pesanan — tarik semua pesanan terbaru ke cache. */
async function segarkanPesanan(): Promise<PesananAdmin[]> {
  const r = await panggil<{ data: PesananAdmin[] }>("/api/admin/pesanan");
  cachePesananAdmin = r.data;
  return cachePesananAdmin;
}
function semuaPesanan(): PesananAdmin[] {
  return cachePesananAdmin;
}

// ---------- Hitungan dasbor ----------
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const awalHari = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const persenNaik = (kini: number, lalu: number) => (lalu > 0 ? ((kini - lalu) / lalu) * 100 : null);

// Kelompokkan omzet ke beberapa "ember" waktu untuk grafik area
function deretPenjualan(pesanan: PesananAdmin[], rentang: Rentang) {
  const kini = new Date();
  type Ember = { mulai: number; selesai: number; label: string; tanggal: string };
  const ember: Ember[] = [];

  if (rentang === "7h" || rentang === "30h") {
    const n = rentang === "7h" ? 7 : 30;
    const hariIni = awalHari(kini).getTime();
    for (let i = n * 2 - 1; i >= 0; i--) {
      const mulai = hariIni - i * HARI;
      const d = new Date(mulai);
      ember.push({ mulai, selesai: mulai + HARI, label: `${d.getDate()} ${BULAN[d.getMonth()]}`, tanggal: d.toISOString() });
    }
  } else if (rentang === "3b") {
    const akhir = awalHari(kini).getTime() + HARI;
    for (let i = 25; i >= 0; i--) {
      const mulai = akhir - (i + 1) * 7 * HARI;
      const d = new Date(mulai);
      ember.push({ mulai, selesai: mulai + 7 * HARI, label: `${d.getDate()} ${BULAN[d.getMonth()]}`, tanggal: d.toISOString() });
    }
  } else {
    for (let i = 23; i >= 0; i--) {
      const d = new Date(kini.getFullYear(), kini.getMonth() - i, 1);
      const s = new Date(kini.getFullYear(), kini.getMonth() - i + 1, 1);
      ember.push({ mulai: d.getTime(), selesai: s.getTime(), label: `${BULAN[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, tanggal: d.toISOString() });
    }
  }

  const nilai = ember.map((e) =>
    pesanan.filter((p) => { const t = new Date(p.tanggal).getTime(); return t >= e.mulai && t < e.selesai; }).reduce((n, p) => n + p.total, 0)
  );
  // Separuh pertama = periode sebelumnya (untuk persen naik/turun), separuh kedua = yang digambar
  const separuh = ember.length / 2;
  const titik = ember.slice(separuh).map((e, i) => ({ label: e.label, tanggal: e.tanggal, nilai: nilai[separuh + i] }));
  const total = titik.reduce((n, t) => n + t.nilai, 0);
  const totalLalu = nilai.slice(0, separuh).reduce((n, v) => n + v, 0);
  // Persen hanya dihitung bila data sudah ada sejak awal periode pembanding (kalau tidak, angkanya menyesatkan)
  const pesananTertua = Math.min(...pesanan.map((p) => new Date(p.tanggal).getTime()));
  const cukupData = pesanan.length > 0 && pesananTertua <= ember[0].mulai + HARI;
  return { titik, total, persen: cukupData ? persenNaik(total, totalLalu) : null };
}

/** GET /api/admin/dasbor — ringkasan untuk halaman Dasbor. */
export async function ambilDasbor(rentang: Rentang = "30h"): Promise<Dasbor> {
  const [semua] = await Promise.all([segarkanPesanan(), ambilPengaturan().catch(() => undefined), ambilPesanKontak().catch(() => [] as PesanKontak[]), muatKatalogDariServer()]);
  const sah = semua.filter(masukOmzet); // omzet tidak menghitung pesanan batal, menunggu bayar, atau gagal bayar
  const kini = new Date();
  const awalBulan = new Date(kini.getFullYear(), kini.getMonth(), 1).getTime();
  const awalBulanLalu = new Date(kini.getFullYear(), kini.getMonth() - 1, 1).getTime();
  const waktu = (p: PesananAdmin) => new Date(p.tanggal).getTime();

  const bulanIni = sah.filter((p) => waktu(p) >= awalBulan);
  // Bulan lalu dibandingkan pada tanggal yang sama (1 s.d. hari ini), supaya adil
  const batasLalu = awalBulanLalu + (kini.getTime() - awalBulan);
  const bulanLalu = sah.filter((p) => waktu(p) >= awalBulanLalu && waktu(p) < batasLalu);
  const omzetBulanIni = bulanIni.reduce((n, p) => n + p.total, 0);

  // Stok: ukuran yang tinggal sedikit, dan produk yang semua ukurannya habis
  const ambang = ambangStok();
  let ukuranMenipis = 0;
  let produkHabis = 0;
  for (const p of semuaProduk()) {
    const stok = p.ukuran.map((u) => stokUkuran(p.id, u));
    ukuranMenipis += stok.filter((s) => s > 0 && s <= ambang).length;
    if (stok.every((s) => s === 0)) produkHabis++;
  }

  // Jumlah pesanan 6 bulan terakhir (bulan berjalan disorot)
  const pesananPerBulan = Array.from({ length: 6 }, (_, k) => {
    const i = 5 - k;
    const mulai = new Date(kini.getFullYear(), kini.getMonth() - i, 1);
    const selesai = new Date(kini.getFullYear(), kini.getMonth() - i + 1, 1);
    const jumlah = semua.filter((p) => waktu(p) >= mulai.getTime() && waktu(p) < selesai.getTime()).length;
    return { label: BULAN[mulai.getMonth()], jumlah, berjalan: i === 0 };
  });

  // Produk terlaris: jumlah terjual dari pesanan yang tidak batal
  const hitung = new Map<string, { terjual: number; omzet: number }>();
  for (const p of sah) for (const i of p.items) {
    const h = hitung.get(i.id) ?? { terjual: 0, omzet: 0 };
    h.terjual += i.jumlah;
    h.omzet += i.harga * i.jumlah;
    hitung.set(i.id, h);
  }
  const terlaris = [...hitung.entries()]
    .map(([id, h]) => ({ produk: semuaProduk().find((p) => p.id === id)!, ...h }))
    .filter((x) => x.produk)
    .sort((a, b) => b.terjual - a.terjual || b.omzet - a.omzet)
    .slice(0, 5);

  return {
    penjualan: deretPenjualan(sah, rentang),
    omzetBulanIni,
    persenOmzet: persenNaik(omzetBulanIni, bulanLalu.reduce((n, p) => n + p.total, 0)),
    pesananBulanIni: semua.filter((p) => waktu(p) >= awalBulan).length,
    perhatian: {
      ukuranMenipis,
      produkHabis,
      belumDiproses: semua.filter((p) => p.status === "diproses").length,
      pesanBelumDibaca: cachePesanBelumDibaca,
      ambang,
    },
    pesananPerBulan,
    pesananTerbaru: semua.slice(0, 5),
    terlaris,
  };
}

/** GET /api/admin/notifikasi — jumlah hal baru untuk titik di ikon lonceng. */
export async function ambilNotifikasi(): Promise<{ pesananBaru: number; pesanBelumDibaca: number }> {
  const r = await panggil<{ pesananBaru: number; pesanBelumDibaca: number }>("/api/admin/notifikasi");
  return { pesananBaru: r.pesananBaru, pesanBelumDibaca: r.pesanBelumDibaca };
}

// =====================================================================
// PRODUK (tahap 2)
// =====================================================================

/** Galat validasi, bentuknya sama dengan respons 422 di kontrak: { pesan, galat: { kolom: pesan } } */
export class GalatValidasi extends Error {
  galat: Record<string, string>;
  constructor(pesan: string, galat: Record<string, string> = {}) {
    super(pesan);
    this.galat = galat;
  }
}

export const DAFTAR_RAK: Rak[] = ["lookbook", "wanita", "pria", "streetwear", "sepatu", "tas", "kacamata"];
export const DAFTAR_KATEGORI: Kategori[] = ["wanita", "pria", "sepatu", "tas", "kacamata"];
export const SET_UKURAN = {
  baju: ["S", "M", "L", "XL"],
  sepatu: ["40", "41", "42", "43", "44", "45", "46"],
  tas: ["Satu ukuran"],
  kacamata: ["Sempit", "Sedang", "Lebar"],
} as const;
export type JenisUkuran = keyof typeof SET_UKURAN;
export { NAMA_RAK };

// Isian formulir produk (tanpa id; urutan opsional)
export type ProdukMasukan = {
  nama: string;
  kategori: Kategori;
  rak: Rak;
  jenis: string;
  harga: number;
  deskripsi: string;
  gambar: string;
  urutan?: number;
  aktif: boolean;
  ukuran: UkuranStok[];
};

// Produk untuk tampilan admin: data katalog + URL foto siap pakai + total stok
export type ProdukAdmin = ProdukKatalog & { gambarUrl: string; totalStok: number };
const keAdmin = (p: ProdukKatalog): ProdukAdmin => ({
  ...p,
  gambarUrl: urlGambar(p.gambar),
  totalStok: p.ukuran.reduce((n, u) => n + u.stok, 0),
});

/** Periksa isian produk. Mengembalikan galat per kolom (kosong = sah). Dipakai formulir & "server". */
export function periksaProduk(d: Partial<ProdukMasukan>): Record<string, string> {
  const g: Record<string, string> = {};
  const nama = (d.nama ?? "").trim();
  if (nama.length < 2) g.nama = "Isi nama produk, minimal 2 huruf.";
  else if (nama.length > 80) g.nama = "Nama produk maksimal 80 huruf.";
  if (!d.kategori || !DAFTAR_KATEGORI.includes(d.kategori)) g.kategori = "Pilih kategori.";
  if (!d.rak || !DAFTAR_RAK.includes(d.rak)) g.rak = "Pilih rak tempat produk dipajang.";
  if (d.harga === undefined || Number.isNaN(d.harga)) g.harga = "Isi harga dalam rupiah.";
  else if (!Number.isInteger(d.harga)) g.harga = "Harga harus angka bulat (tanpa koma).";
  else if (d.harga < 1000) g.harga = "Harga minimal Rp1.000.";
  else if (d.harga > 100_000_000) g.harga = "Harga maksimal Rp100.000.000.";
  if ((d.deskripsi ?? "").trim().length < 10) g.deskripsi = "Tulis deskripsi minimal 10 huruf.";
  if (!d.gambar) g.gambar = "Unggah foto produk.";
  if (!d.ukuran || d.ukuran.length === 0) g.ukuran = "Pilih minimal satu ukuran yang dijual.";
  else if (d.ukuran.some((u) => !Number.isInteger(u.stok) || u.stok < 0 || u.stok > 9999))
    g.ukuran = "Stok tiap ukuran harus angka bulat 0–9999.";
  if (d.urutan !== undefined && (!Number.isInteger(d.urutan) || d.urutan < 0)) g.urutan = "Urutan harus angka bulat 0 atau lebih.";
  return g;
}

// Ukuran disimpan berurutan sesuai kontrak (S, M, L, XL, 40…46, Sempit/Sedang/Lebar, Satu ukuran)
const urutkanUkuranStok = (u: UkuranStok[]) =>
  [...u].sort((a, b) => URUTAN_UKURAN.indexOf(a.ukuran) - URUTAN_UKURAN.indexOf(b.ukuran));

// Header standar untuk request ke Backend Admin (otomatis menyertakan JWT jika sudah login)
function headerAdmin(denganJson = false): Record<string, string> {
  const h: Record<string, string> = {
    "X-Tunnel-Skip-AntiPhishing-Page": "true",
  };
  if (denganJson) h["Content-Type"] = "application/json";
  const token = bacaToken();
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

const tunda = () => new Promise((r) => setTimeout(r, 120)); // masih dipakai fitur lain yang belum disambung

/** GET /api/admin/produk — semua produk termasuk yang nonaktif, dengan stok. */
export async function ambilProdukAdmin(): Promise<ProdukAdmin[]> {
  const res = await fetch(`${API_URL}/api/admin/produk`, {
    headers: headerAdmin(),
  });
  const json = (await res.json()) as { success?: boolean; pesan?: string; data?: ProdukKatalog[] };
  if (!res.ok || !Array.isArray(json.data)) {
    throw new Error(json.pesan || "Gagal mengambil daftar produk dari Backend.");
  }
  return json.data.map((p) => keAdmin({ ...p, ukuran: urutkanUkuranStok(p.ukuran ?? []) }));
}

/** Satu produk (untuk formulir ubah). */
export async function ambilProdukAdminSatu(id: string): Promise<ProdukAdmin | null> {
  const semua = await ambilProdukAdmin();
  return semua.find((p) => p.id === id) ?? null;
}

/** POST /api/admin/produk */
export async function tambahProduk(d: ProdukMasukan): Promise<ProdukAdmin> {
  const galat = periksaProduk(d);
  if (Object.keys(galat).length) throw new GalatValidasi("Ada isian yang belum benar.", galat);

  const res = await fetch(`${API_URL}/api/admin/produk`, {
    method: "POST",
    headers: headerAdmin(true),
    body: JSON.stringify({ ...d, ukuran: urutkanUkuranStok(d.ukuran) }),
  });
  const json = (await res.json()) as {
    success?: boolean;
    pesan?: string;
    galat?: Record<string, string>;
    data?: ProdukKatalog;
  };
  if (!res.ok || !json.data) {
    throw new GalatValidasi(json.pesan || "Gagal menambah produk.", json.galat || {});
  }

  await muatKatalogDariServer();
  return keAdmin({ ...json.data, ukuran: urutkanUkuranStok(json.data.ukuran ?? d.ukuran), dibuatAdmin: true });
}

/** PUT /api/admin/produk/{id} (formulir ubah mengirim stok sekalian, supaya cukup sekali simpan) */
export async function ubahProduk(id: string, d: Partial<ProdukMasukan>): Promise<ProdukAdmin> {
  if (d.nama !== undefined) {
    const lama = await ambilProdukAdminSatu(id);
    if (!lama) throw new GalatValidasi("Data tidak ditemukan.");
    const galat = periksaProduk({ ...lama, ...d });
    if (Object.keys(galat).length) throw new GalatValidasi("Ada isian yang belum benar.", galat);
  }

  const kiriman = d.ukuran ? { ...d, ukuran: urutkanUkuranStok(d.ukuran) } : d;
  const res = await fetch(`${API_URL}/api/admin/produk/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: headerAdmin(true),
    body: JSON.stringify(kiriman),
  });
  const json = (await res.json()) as {
    success?: boolean;
    pesan?: string;
    galat?: Record<string, string>;
    data?: ProdukKatalog;
  };
  if (!res.ok || !json.data) {
    throw new GalatValidasi(json.pesan || "Gagal mengubah produk.", json.galat || {});
  }

  await muatKatalogDariServer();
  const terbaru = await ambilProdukAdminSatu(id);
  return terbaru ?? keAdmin({ ...json.data, ukuran: d.ukuran ?? [] });
}

/** PUT /api/admin/produk/{id}/stok — body { "S": 5, "M": 0 } */
export async function aturStok(id: string, stok: Record<string, number>): Promise<ProdukAdmin> {
  const lama = await ambilProdukAdminSatu(id);
  if (!lama) throw new GalatValidasi("Data tidak ditemukan.");
  return ubahProduk(id, { ukuran: lama.ukuran.map((u) => (u.ukuran in stok ? { ...u, stok: stok[u.ukuran] } : u)) });
}

/** Produk ini pernah ada di pesanan mana pun? */
export async function pernahDipesan(id: string): Promise<boolean> {
  await segarkanPesanan();
  return semuaPesanan().some((o) => o.items.some((i) => i.id === id));
}

/** DELETE /api/admin/produk/{id} — bila sudah pernah dipesan, cukup dinonaktifkan (sesuai kontrak). */
export async function hapusProduk(id: string): Promise<{ dihapus: boolean; pesan: string }> {
  const res = await fetch(`${API_URL}/api/admin/produk/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: headerAdmin(),
  });
  const json = (await res.json()) as { success?: boolean; dihapus?: boolean; pesan?: string };
  if (!res.ok) {
    throw new GalatValidasi(json.pesan || "Gagal menghapus produk.");
  }

  await muatKatalogDariServer();
  return { dihapus: Boolean(json.dihapus), pesan: json.pesan || "Produk berhasil dihapus." };
}

/**
 * POST /api/admin/unggah-gambar — foto diperkecil dulu di browser (sisi terpanjang 900 px, WebP),
 * lalu dikirim ke Backend yang menyimpannya di Supabase Storage dan membalas alamat publiknya.
 */
export async function unggahGambar(file: File): Promise<{ gambar: string }> {
  const salahFormat = "Format foto harus JPG, PNG, atau WebP.";
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new GalatValidasi(salahFormat, { gambar: salahFormat });
  if (file.size > 8 * 1024 * 1024) throw new GalatValidasi("Ukuran foto maksimal 8 MB.", { gambar: "Ukuran foto maksimal 8 MB." });
  const bitmap = await createImageBitmap(file).catch(() => null);
  const tidakTerbaca = "Foto tidak bisa dibaca. Coba file lain.";
  if (!bitmap) throw new GalatValidasi(tidakTerbaca, { gambar: tidakTerbaca });
  const skala = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const kanvas = document.createElement("canvas");
  kanvas.width = Math.round(bitmap.width * skala);
  kanvas.height = Math.round(bitmap.height * skala);
  kanvas.getContext("2d")!.drawImage(bitmap, 0, 0, kanvas.width, kanvas.height);
  bitmap.close();
  // Turunkan mutu sampai cukup kecil (server membatasi 3 MB)
  let hasil = "";
  for (const mutu of [0.85, 0.75, 0.6, 0.45]) {
    hasil = kanvas.toDataURL("image/webp", mutu);
    if (hasil.length < 1_500_000) break;
  }
  try {
    const r = await panggil<{ gambar: string }>("/api/admin/unggah-gambar", { method: "POST", body: { data: hasil } });
    return { gambar: r.gambar };
  } catch (e) {
    throw new GalatValidasi((e as Error).message, { gambar: (e as Error).message });
  }
}

// =====================================================================
// PESANAN (tahap 3)
// =====================================================================

export const URUTAN_STATUS: StatusPesanan[] = ["diproses", "dikirim", "selesai"];
export const LABEL_STATUS: Record<StatusPesanan, string> = { diproses: "Diproses", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal" };

// Status berikutnya yang boleh (aturan kontrak): diproses -> dikirim -> selesai; batal dari diproses/dikirim
export function statusBerikutnya(s: StatusPesanan): StatusPesanan | null {
  return s === "diproses" ? "dikirim" : s === "dikirim" ? "selesai" : null;
}
export const bisaDibatalkan = (s: StatusPesanan) => s === "diproses" || s === "dikirim";

export type SaringPesanan = {
  status?: StatusPesanan | "";
  q?: string; // nomor atau nama
  dari?: string; // YYYY-MM-DD (termasuk)
  sampai?: string; // YYYY-MM-DD (termasuk)
};

// Tanggal lokal "YYYY-MM-DD" -> batas waktu (awal hari / akhir hari)
const awalTanggal = (t: string) => new Date(`${t}T00:00:00`).getTime();
const akhirTanggal = (t: string) => new Date(`${t}T23:59:59.999`).getTime();

/**
 * GET /api/admin/pesanan — semua pesanan (Checkout + contoh), terbaru di atas.
 * Filter status, q (nomor/nama), dan rentang tanggal. `jumlahPerStatus` dihitung setelah filter
 * q & tanggal (tanpa filter status), untuk angka di tab status.
 */
export async function ambilPesananAdmin(s: SaringPesanan = {}): Promise<{ data: PesananAdmin[]; jumlahPerStatus: Record<StatusPesanan | "semua", number> }> {
  await segarkanPesanan();
  const q = (s.q ?? "").trim().toLowerCase();
  const dari = s.dari ? awalTanggal(s.dari) : -Infinity;
  const sampai = s.sampai ? akhirTanggal(s.sampai) : Infinity;
  const sebelumStatus = semuaPesanan().filter((p) => {
    const t = new Date(p.tanggal).getTime();
    if (t < dari || t > sampai) return false;
    if (q && !p.nomor.toLowerCase().includes(q) && !p.nama.toLowerCase().includes(q)) return false;
    return true;
  });
  const jumlahPerStatus = { semua: sebelumStatus.length, diproses: 0, dikirim: 0, selesai: 0, batal: 0 };
  for (const p of sebelumStatus) jumlahPerStatus[p.status]++;
  return { data: s.status ? sebelumStatus.filter((p) => p.status === s.status) : sebelumStatus, jumlahPerStatus };
}

/** GET /api/pesanan/{nomor} — detail satu pesanan (admin boleh melihat semua). */
export async function ambilPesanan(nomor: string): Promise<PesananAdmin | null> {
  if (!semuaPesanan().length) await segarkanPesanan();
  return semuaPesanan().find((p) => p.nomor === nomor) ?? null;
}

/**
 * PUT /api/admin/pesanan/{nomor}/status — body { status }.
 * Aturan: diproses -> dikirim -> selesai; batal hanya dari diproses/dikirim.
 * Batal = stok tiap barang dikembalikan ke ukurannya (di mode tiruan juga), dicatat di riwayat.
 */
export async function ubahStatusPesanan(nomor: string, status: StatusPesanan): Promise<PesananAdmin> {
  const lama = await ambilPesanan(nomor);
  if (!lama) throw new GalatValidasi("Data tidak ditemukan.");
  const sah = status === "batal" ? bisaDibatalkan(lama.status) : statusBerikutnya(lama.status) === status;
  if (!sah) {
    throw new GalatValidasi(`Status tidak bisa diubah dari ${LABEL_STATUS[lama.status]} ke ${LABEL_STATUS[status]}.`, { status: "Perubahan status tidak sah." });
  }
  try {
    // Server menegakkan aturan yang sama (termasuk "belum dibayar tidak bisa dikirim") dan mengembalikan stok saat batal
    const r = await panggil<{ data: PesananAdmin }>(`/api/admin/pesanan/${encodeURIComponent(nomor)}/status`, { method: "PUT", body: { status } });
    cachePesananAdmin = cachePesananAdmin.map((p) => (p.nomor === nomor ? r.data : p));
    if (status === "batal") await muatKatalogDariServer();
    return r.data;
  } catch (e) {
    throw new GalatValidasi((e as Error).message, { status: (e as Error).message });
  }
}

// =====================================================================
// PELANGGAN & PESAN KONTAK (tahap 4)
// =====================================================================

export type Pelanggan = {
  nama: string;
  email: string;
  dibuat: string; // tanggal daftar (ISO)
  jumlahPesanan: number;
  totalBelanja: number; // tanpa pesanan batal
  pesananTerakhir: string | null;
};

/**
 * GET /api/admin/pelanggan — akun pembeli + jumlah pesanan & total belanja.
 * Hanya baca. Kata sandi / hash TIDAK ikut dikirim oleh server.
 */
export async function ambilPelanggan(): Promise<Pelanggan[]> {
  const r = await panggil<{ data: Pelanggan[]; tamu: { jumlahPesanan: number; totalBelanja: number } }>("/api/admin/pelanggan");
  cacheTamu = r.tamu;
  return r.data;
}

/** Ringkasan pembeli tamu (pesanan tanpa akun), untuk catatan di halaman Pelanggan. Dipanggil setelah ambilPelanggan(). */
export async function ambilRingkasanTamu(): Promise<{ jumlahPesanan: number; totalBelanja: number }> {
  return cacheTamu;
}

export type { PesanKontak };

/** GET /api/admin/pesan-kontak — terbaru di atas. */
export async function ambilPesanKontak(): Promise<PesanKontak[]> {
  const r = await panggil<{ data: PesanKontak[] }>("/api/admin/pesan-kontak");
  cachePesanBelumDibaca = r.data.filter((m) => !m.dibaca).length;
  return r.data;
}

/** PUT /api/admin/pesan-kontak/{id} — tandai sudah/belum dibaca. */
export async function tandaiPesanKontak(id: string, dibaca = true): Promise<PesanKontak> {
  try {
    const r = await panggil<{ data: PesanKontak }>(`/api/admin/pesan-kontak/${encodeURIComponent(id)}`, { method: "PUT", body: { dibaca } });
    return r.data;
  } catch (e) {
    throw new GalatValidasi((e as Error).message);
  }
}

/** DELETE /api/admin/pesan-kontak/{id}. */
export async function hapusPesanKontak(id: string): Promise<void> {
  try {
    await panggil(`/api/admin/pesan-kontak/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (e) {
    throw new GalatValidasi((e as Error).message);
  }
}

// =====================================================================
// LOOK & PENGATURAN (tahap 5)
// =====================================================================

export type { JenisLook, LookTersimpan, Pengaturan };
export { lookBawaan, AMBANG_BAWAAN };

/** Look Hero / Intro Pria, urut menurut `urutan`; `produk` = id produk untuk titik 1, 2, 3. (Isi produk dari server sudah ditempel ke cache lewat muatLookDariServer.) */
export async function ambilLook(jenis: JenisLook): Promise<(LookTersimpan & { fotoUrl: string })[]> {
  await muatLookDariServer().catch(() => undefined);
  return bacaLook()
    .filter((l) => l.jenis === jenis)
    .sort((a, b) => a.urutan - b.urutan)
    .map((l) => ({ ...l, fotoUrl: urlGambar(l.foto) }));
}

/**
 * PUT /api/admin/look/{jenis}/{urutan} — body { produk: [id1, id2, id3], nama, foto }.
 * Aturan: tepat 3 produk, tidak boleh kembar. Server juga memeriksa produknya ada.
 */
export async function ubahLook(jenis: JenisLook, urutan: number, produk: string[]): Promise<LookTersimpan> {
  const galat: Record<string, string> = {};
  if (produk.length !== 3 || produk.some((id) => !id)) galat.produk = "Pilih 3 produk untuk look ini.";
  else if (new Set(produk).size !== 3) galat.produk = "Produk di satu look tidak boleh sama.";
  if (Object.keys(galat).length) throw new GalatValidasi(galat.produk, galat);
  const semua = bacaLook();
  const lama = semua.find((l) => l.jenis === jenis && l.urutan === urutan);
  if (!lama) throw new GalatValidasi("Data tidak ditemukan.");
  try {
    await panggil(`/api/admin/look/${jenis}/${urutan}`, { method: "PUT", body: { produk, nama: lama.nama, foto: lama.foto } });
  } catch (e) {
    throw new GalatValidasi((e as Error).message, { produk: (e as Error).message });
  }
  const baru = { ...lama, produk: [...produk] };
  tulisLook(semua.map((l) => (l === lama ? baru : l)));
  return baru;
}

/** GET /api/admin/pengaturan. Nama brand tetap di data/toko.ts, tidak diatur dari admin. */
export async function ambilPengaturan(): Promise<Required<Pengaturan>> {
  const r = await panggil<{ data: { ambangStok: number } }>("/api/admin/pengaturan");
  ambangCache = r.data.ambangStok;
  return { ambangStok: ambangCache };
}

export function periksaPengaturan(p: Pengaturan): Record<string, string> {
  const g: Record<string, string> = {};
  if (p.ambangStok === undefined || !Number.isInteger(p.ambangStok)) g.ambangStok = "Isi angka bulat.";
  else if (p.ambangStok < 1 || p.ambangStok > 50) g.ambangStok = "Ambang stok antara 1 dan 50.";
  return g;
}

/** PUT /api/admin/pengaturan. */
export async function simpanPengaturan(p: Required<Pengaturan>): Promise<Required<Pengaturan>> {
  const galat = periksaPengaturan(p);
  if (Object.keys(galat).length) throw new GalatValidasi("Ada isian yang belum benar.", galat);
  try {
    const r = await panggil<{ data: { ambangStok: number } }>("/api/admin/pengaturan", { method: "PUT", body: { ambangStok: p.ambangStok } });
    ambangCache = r.data.ambangStok;
    tulisPengaturan({ ambangStok: ambangCache });
    return { ambangStok: ambangCache };
  } catch (e) {
    throw new GalatValidasi((e as Error).message);
  }
}
