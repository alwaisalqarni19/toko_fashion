import { panggil } from "../layanan/api";

/*
  Pesan dari form Kontak. Disimpan di database lewat Backend:
    POST /api/kontak                 kirimPesanKontak (publik, dibatasi 10 pesan per jam per IP)
    GET  /api/admin/pesan-kontak     dibaca admin lewat layanan/adminApi.ts
*/

export type PesanKontak = {
  id: string;
  nama: string;
  email: string;
  topik: string;
  pesan: string;
  tanggal: string; // ISO
  dibaca: boolean;
};

export const TOPIK_KONTAK = ["Pesanan", "Ukuran & stok", "Kerja sama", "Lainnya"] as const;

/** POST /api/kontak — melempar GalatApi (pesan Indonesia) bila ditolak server. */
export async function kirimPesanKontak(d: { nama: string; email: string; topik: string; pesan: string }): Promise<{ pesan: string }> {
  const r = await panggil("/api/kontak", { method: "POST", body: { nama: d.nama.trim(), email: d.email.trim(), topik: d.topik, pesan: d.pesan.trim() } });
  return { pesan: r.pesan ?? "Pesanmu sudah terkirim." };
}
