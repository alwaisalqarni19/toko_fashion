import { panggil } from "./api";
import type { LokasiToko } from "../komponen/peta/Peta";

/* tokoApi — informasi toko yang boleh dilihat publik. GET /api/pengaturan (lokasi toko, diatur admin). */

// Cadangan bila server belum bisa dihubungi (sama dengan isi awal di database)
export const LOKASI_BAWAAN: LokasiToko = { nama: "AISANCE", alamat: "Mataram, Nusa Tenggara Barat", lat: -8.5833, lng: 116.1167 };

export async function ambilLokasiToko(): Promise<LokasiToko> {
  try {
    const r = await panggil<{ data: { lokasiToko: LokasiToko | null } }>("/api/pengaturan");
    return r.data.lokasiToko ?? LOKASI_BAWAAN;
  } catch {
    return LOKASI_BAWAAN;
  }
}
