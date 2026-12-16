import type { Produk } from "../data/produk";
import { cariProduk } from "../data/semuaProduk";
import { panggil } from "./api";

/*
  ulasanApi — Review & Rating produk, tersambung ke Backend (Express + Supabase).
    GET  /api/produk/:id/ulasan        ambilUlasanProduk, ambilRingkasanProduk
    GET  /api/produk/:id/boleh-ulas    bolehMengulas
    POST /api/produk/:id/ulasan        kirimUlasan
    PUT  /api/ulasan/:id               ubahUlasan
    DELETE /api/ulasan/:id             hapusUlasan
    GET  /api/ulasan/ringkasan         ringkasanSemuaProduk (cache) + muatRingkasanSemua
    GET  /api/ulasan/tertinggi         ambilProdukRatingTertinggi
    GET  /api/admin/ulasan             ambilSemuaUlasan
  Aturan sebenarnya dijaga SERVER (hanya pembeli dengan pesanan Selesai, satu ulasan per produk per pesanan).
  Kode di sini hanya memperlancar tampilan.
*/

export type Ulasan = {
  id: string;
  produkId: string;
  pesananId: string;
  userId: string; // id akun sebagai teks
  namaPengguna: string;
  bintang: number; // 1–5
  komentar: string;
  tanggal: string; // ISO
};

export type RingkasanRating = {
  rata: number; // 0 kalau belum ada ulasan
  jumlah: number;
  sebaran: [number, number, number, number, number]; // indeks 0 = bintang 1 ... indeks 4 = bintang 5
};

export type HasilBoleh = { boleh: boolean; pesananId?: string; alasan?: string };
export type ProdukRating = { produk: Produk; rata: number; jumlah: number };

export const KUNCI_ULASAN = "ulasan-produk"; // dipakai hook untuk mendengar perubahan antar-tab
export const EVENT_BERUBAH = "ulasan-berubah";
export const MIN_ULASAN_TERTINGGI = 2; // syarat masuk "Rating Tertinggi" (dijaga juga oleh server)
const BATAS_KOMENTAR = 600;

// Cache ringkasan semua produk untuk kartu (dibaca sinkron oleh banyak kartu sekaligus)
let cacheRingkasan = new Map<string, { rata: number; jumlah: number }>();

function kabari() {
  window.dispatchEvent(new Event(EVENT_BERUBAH));
  try {
    localStorage.setItem(KUNCI_ULASAN, String(Date.now())); // memicu event "storage" di tab lain
  } catch {
    /* abaikan */
  }
}

// Rapikan masukan di browser dulu (server memeriksa lagi)
function periksa(bintang: number, komentar: string) {
  const b = Math.round(bintang);
  if (!(b >= 1 && b <= 5)) throw new Error("Pilih 1 sampai 5 bintang.");
  const k = komentar.trim();
  if (k.length < 3) throw new Error("Tulis komentar singkat, minimal 3 huruf.");
  if (k.length > BATAS_KOMENTAR) throw new Error(`Komentar maksimal ${BATAS_KOMENTAR} huruf.`);
  return { bintang: b, komentar: k };
}

/** Semua ulasan satu produk, terbaru dulu. */
export async function ambilUlasanProduk(produkId: string): Promise<Ulasan[]> {
  const r = await panggil<{ data: Ulasan[] }>(`/api/produk/${encodeURIComponent(produkId)}/ulasan`);
  return r.data;
}

/** Rata-rata, jumlah, dan sebaran bintang 1–5 untuk satu produk. */
export async function ambilRingkasanProduk(produkId: string): Promise<RingkasanRating> {
  const r = await panggil<{ ringkasan: RingkasanRating }>(`/api/produk/${encodeURIComponent(produkId)}/ulasan`);
  return r.ringkasan;
}

/** Bolehkah akun yang sedang masuk mengulas produk ini? (userId tidak dikirim: server membaca dari token) */
export async function bolehMengulas(userId: string | null | undefined, produkId: string): Promise<HasilBoleh> {
  if (!userId) return { boleh: false, alasan: "Masuk dulu untuk menulis ulasan." };
  try {
    const r = await panggil<HasilBoleh>(`/api/produk/${encodeURIComponent(produkId)}/boleh-ulas`);
    return { boleh: r.boleh, pesananId: r.pesananId, alasan: r.alasan };
  } catch (e) {
    return { boleh: false, alasan: (e as Error).message };
  }
}

/** Kirim ulasan baru. */
export async function kirimUlasan(data: { produkId: string; userId: string; namaPengguna: string; bintang: number; komentar: string }): Promise<Ulasan> {
  const bersih = periksa(data.bintang, data.komentar);
  const r = await panggil<{ data: Ulasan }>(`/api/produk/${encodeURIComponent(data.produkId)}/ulasan`, { method: "POST", body: bersih });
  await muatRingkasanSemua(true).catch(() => undefined);
  kabari();
  return r.data;
}

/** Ubah bintang / komentar. Hanya pemilik ulasan (dijaga server). */
export async function ubahUlasan(id: string, _userId: string, data: { bintang: number; komentar: string }): Promise<Ulasan> {
  const bersih = periksa(data.bintang, data.komentar);
  const r = await panggil<{ data: Ulasan }>(`/api/ulasan/${encodeURIComponent(id)}`, { method: "PUT", body: bersih });
  await muatRingkasanSemua(true).catch(() => undefined);
  kabari();
  return r.data;
}

/** Hapus ulasan: pemilik menghapus miliknya, admin menghapus siapa pun (server menentukan dari token). */
export async function hapusUlasan(id: string, _userId?: string): Promise<void> {
  await panggil(`/api/ulasan/${encodeURIComponent(id)}`, { method: "DELETE" });
  await muatRingkasanSemua(true).catch(() => undefined);
  kabari();
}

/** Semua ulasan (untuk admin), terbaru dulu. */
export async function ambilSemuaUlasan(): Promise<Ulasan[]> {
  const r = await panggil<{ data: Ulasan[] }>("/api/admin/ulasan");
  return r.data;
}

/** Produk dengan rata-rata tertinggi (min. 2 ulasan; seri -> ulasan lebih banyak, lalu terbaru). */
export async function ambilProdukRatingTertinggi(batas = 6): Promise<ProdukRating[]> {
  const r = await panggil<{ data: { produk: { id: string }; rata: number; jumlah: number }[] }>(`/api/ulasan/tertinggi?batas=${batas}`);
  // Bentuk Produk untuk tampilan diambil dari katalog (bentuk "ukuran" di server berbeda: berisi stok)
  return r.data.flatMap((x) => {
    const produk = cariProduk(x.produk.id);
    return produk ? [{ produk, rata: x.rata, jumlah: x.jumlah }] : [];
  });
}

// ---------- Untuk kartu produk (banyak kartu sekaligus) ----------

/** Tarik ringkasan semua produk dari server lalu simpan di cache. */
// Banyak rak (Etalase) memanggil ini bersamaan saat halaman dibuka: gabungkan jadi SATU permintaan,
// dan pakai ulang hasilnya beberapa detik supaya tidak cepat kena batas permintaan server (429).
// paksa = true setelah ulasan ditambah/diubah/dihapus supaya angka langsung segar.
const UMUR_CACHE_RINGKASAN = 5000;
let janjiRingkasan: Promise<Map<string, { rata: number; jumlah: number }>> | null = null;
let waktuRingkasan = 0;
export function muatRingkasanSemua(paksa = false): Promise<Map<string, { rata: number; jumlah: number }>> {
  if (!paksa && janjiRingkasan && Date.now() - waktuRingkasan < UMUR_CACHE_RINGKASAN) return janjiRingkasan;
  waktuRingkasan = Date.now();
  const janji = panggil<{ data: Record<string, { rata: number; jumlah: number }> }>("/api/ulasan/ringkasan").then((r) => {
    cacheRingkasan = new Map(Object.entries(r.data));
    return cacheRingkasan;
  });
  janji.catch(() => {
    if (janjiRingkasan === janji) janjiRingkasan = null; // gagal: jangan disimpan, coba lagi lain kali
  });
  janjiRingkasan = janji;
  return janji;
}

/** Ringkasan semua produk dari cache: Map produkId -> { rata, jumlah }. Isi cache datang dari muatRingkasanSemua(). */
export function ringkasanSemuaProduk(): Map<string, { rata: number; jumlah: number }> {
  return cacheRingkasan;
}

// Rata-rata untuk ditampilkan: satu angka di belakang koma, gaya Indonesia ("4,7")
export const formatRata = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
