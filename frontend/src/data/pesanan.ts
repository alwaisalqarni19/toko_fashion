import type { ItemKeranjang } from "../context/KeranjangContext";

/*
  Tipe & pembantu pesanan. Data asli datang dari Backend (layanan/pesananApi.ts) dan hanya disimpan di
  memori selama halaman terbuka (nama, alamat, dan HP tidak ditaruh di penyimpanan browser).
  - Status: diproses -> dikirim -> selesai, atau batal (diubah admin / pembayaran gagal), huruf kecil.
  - Pembeli tamu: email = null; hanya admin yang melihat pesanannya.
*/

export type KodeStatus = "diproses" | "dikirim" | "selesai" | "batal";
export type RiwayatStatus = { status: KodeStatus; waktu: string };

// Status pembayaran online (layanan/pembayaranApi.ts). Pesanan lama / metode lain = "manual".
export type StatusBayar = "menunggu" | "lunas" | "gagal" | "kedaluwarsa" | "manual";

export type Pesanan = {
  nomor: string;
  email: string | null; // null = pembeli tamu
  nama: string;
  alamat: string;
  hp?: string;
  lat?: number; // titik antar dari peta (opsional)
  lng?: number;
  metode: string;
  items: ItemKeranjang[];
  total: number;
  tanggal: string; // ISO
  status?: KodeStatus;
  riwayat?: RiwayatStatus[];
  // Pembayaran online (opsional, hanya untuk metode "Pembayaran online")
  status_bayar?: StatusBayar;
  snap_token?: string; // token dari buatPembayaran(), dipakai lagi untuk "Bayar sekarang"
  dibayar_at?: string; // kapan lunas (ISO)
  batas_batal?: string; // pesanan lunas masih bisa dibatalkan pembeli sampai ini (15 menit setelah bayar)
  batas_bayar?: string; // ISO; lewat dari ini status menjadi "kedaluwarsa"
};

// Label tampilan ("Diproses", dst.)
export type StatusPesanan = "Diproses" | "Dikirim" | "Selesai" | "Batal";
export const LABEL_STATUS: Record<KodeStatus, StatusPesanan> = { diproses: "Diproses", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal" };

// ---------- Pesanan akun yang sedang masuk (data asli dari Backend, disimpan di memori, BUKAN di localStorage) ----------
// Pesanan memuat nama, alamat, dan HP, jadi sengaja tidak ditaruh di penyimpanan browser.
let cachePesanan: Pesanan[] = [];

export function bacaPesananCheckout(): Pesanan[] {
  return cachePesanan;
}

/** Ganti seluruh cache (dipakai setelah GET /api/pesanan/saya). */
export function isiPesanan(daftar: Pesanan[]) {
  cachePesanan = daftar;
}

/** Masukkan / perbarui satu pesanan di cache (balasan POST /api/pesanan atau GET /api/pesanan/:nomor). */
export function simpanPesanan(p: Pesanan) {
  cachePesanan = [p, ...cachePesanan.filter((x) => x.nomor !== p.nomor)];
}

/** Kosongkan cache (saat keluar akun). */
export function kosongkanPesanan() {
  cachePesanan = [];
}

// Pesanan milik satu akun, terbaru di atas
export function pesananMilik(email: string): Pesanan[] {
  return cachePesanan.filter((p) => p.email === email).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

// Kode status: yang tersimpan, atau perkiraan dari umur untuk pesanan lama tanpa status
export function kodeStatus(p: Pesanan, sekarang = Date.now()): KodeStatus {
  if (p.status) return p.status;
  const umurMenit = (sekarang - new Date(p.tanggal).getTime()) / 60000;
  if (umurMenit < 10) return "diproses";
  if (umurMenit < 60 * 24) return "dikirim";
  return "selesai";
}

export function statusPesanan(p: Pesanan, sekarang = Date.now()): StatusPesanan {
  return LABEL_STATUS[kodeStatus(p, sekarang)];
}

export const formatTanggal = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Status bayar sebuah pesanan; pesanan tanpa field ini dianggap "manual"
export const statusBayar = (p: Pick<Pesanan, "status_bayar">): StatusBayar => p.status_bayar ?? "manual";

export const LABEL_BAYAR: Record<StatusBayar, string> = {
  menunggu: "Menunggu pembayaran",
  lunas: "Lunas",
  gagal: "Gagal",
  kedaluwarsa: "Kedaluwarsa",
  manual: "Manual",
};
