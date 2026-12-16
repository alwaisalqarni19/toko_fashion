import { panggil } from "./api";
import { isiPesanan, simpanPesanan, type Pesanan } from "../data/pesanan";

/*
  pesananApi — pesanan pembeli, tersambung ke Backend.
    POST /api/pesanan        buatPesanan    (tamu boleh; "Pembayaran online" wajib masuk akun)
    GET  /api/pesanan/saya   muatPesananSaya
    GET  /api/pesanan/:nomor muatPesanan
  Total & stok dihitung SERVER dari harga di database; yang dikirim hanya id, ukuran, jumlah.
*/

export type IsiPesanan = {
  nama: string;
  alamat: string;
  hp: string;
  metode: string;
  items: { id: string; ukuran: string; jumlah: number }[];
  lat?: number | null; // titik antar dari peta (opsional)
  lng?: number | null;
};

/** Buat pesanan. Melempar GalatApi (mis. "Stok tidak cukup: ...") bila ditolak server. */
export async function buatPesanan(d: IsiPesanan): Promise<Pesanan> {
  const r = await panggil<{ data: Pesanan }>("/api/pesanan", { method: "POST", body: d });
  simpanPesanan(r.data);
  return r.data;
}

/** Tarik semua pesanan akun yang masuk ke cache. */
export async function muatPesananSaya(): Promise<Pesanan[]> {
  const r = await panggil<{ data: Pesanan[] }>("/api/pesanan/saya");
  isiPesanan(r.data);
  return r.data;
}

/** Pembeli membatalkan pesanannya sendiri (hanya yang belum dikirim dan belum lunas). */
export async function batalkanPesananSaya(nomor: string): Promise<Pesanan> {
  const r = await panggil<{ data: Pesanan }>(`/api/pesanan/${encodeURIComponent(nomor)}/batal`, { method: "POST" });
  simpanPesanan(r.data);
  return r.data;
}

/** Tarik satu pesanan (pemilik/admin). */
export async function muatPesanan(nomor: string): Promise<Pesanan> {
  const r = await panggil<{ data: Pesanan }>(`/api/pesanan/${encodeURIComponent(nomor)}`);
  simpanPesanan(r.data);
  return r.data;
}
