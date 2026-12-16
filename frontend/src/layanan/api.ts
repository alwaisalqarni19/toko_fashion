import { API_URL } from "../data/katalog";
import { bacaToken } from "../context/AkunContext";

/*
  api.ts — satu-satunya pintu fetch ke Backend (Express + Supabase) untuk layanan baru.
  Semua balasan Backend berbentuk { success, pesan?, galat?, data?, ... }.
  panggil() melempar GalatApi (pesan sudah berbahasa Indonesia) bila gagal, jadi halaman cukup try/catch.
*/
export class GalatApi extends Error {
  status: number;
  galat: Record<string, string>;
  constructor(pesan: string, status = 0, galat: Record<string, string> = {}) {
    super(pesan);
    this.name = "GalatApi";
    this.status = status;
    this.galat = galat;
  }
}

type Opsi = { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; masuk?: boolean };

export async function panggil<T = Record<string, unknown>>(jalur: string, o: Opsi = {}): Promise<T & { success: boolean; pesan?: string }> {
  const header: Record<string, string> = { "X-Tunnel-Skip-AntiPhishing-Page": "true" };
  if (o.body !== undefined) header["Content-Type"] = "application/json";
  // Token selalu dikirim bila ada (rute publik mengabaikannya; rute opsional seperti checkout memakainya)
  const token = bacaToken();
  if (token) header.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${jalur}`, { method: o.method ?? "GET", headers: header, body: o.body !== undefined ? JSON.stringify(o.body) : undefined });
  } catch {
    throw new GalatApi("Tidak bisa terhubung ke server. Pastikan internetmu aktif, lalu coba lagi.");
  }
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; pesan?: string; galat?: Record<string, string> };
  if (!res.ok || json.success === false) {
    throw new GalatApi(json.pesan || `Permintaan gagal (${res.status}).`, res.status, json.galat ?? {});
  }
  return json as T & { success: boolean; pesan?: string };
}
