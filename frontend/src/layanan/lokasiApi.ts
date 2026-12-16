import { panggil } from "./api";
import { bacaToken } from "../context/AkunContext";

/*
  lokasiApi — Peta & buku alamat pengiriman, tersambung ke Backend:
    GET    /api/lokasi/cari?q=...         cariLokasi      (OpenStreetMap Nominatim lewat server)
    GET    /api/lokasi/reverse?lat=&lng=  reverseLokasi
    GET    /api/lokasi/alamat             ambilAlamatSaya (login)
    POST   /api/lokasi/alamat             simpanAlamatBaru (login)
    DELETE /api/lokasi/alamat/:id         hapusAlamat     (login)
*/

export type HasilCariLokasi = { nama: string; alamat: string; lat: number; lng: number };

export type AlamatTersimpan = {
  id: number;
  label: string;
  penerima: string;
  hp: string;
  alamat: string;
  catatan?: string;
  latitude?: number | null;
  longitude?: number | null;
  utama: boolean;
  created_at: string;
};

export type DataAlamatBaru = {
  label: string;
  penerima: string;
  hp: string;
  alamat: string;
  catatan?: string;
  latitude?: number | null;
  longitude?: number | null;
  utama?: boolean;
};

export function urlGoogleMaps(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export async function cariLokasi(q: string): Promise<HasilCariLokasi[]> {
  const r = await panggil<{ data: HasilCariLokasi[] }>(`/api/lokasi/cari?q=${encodeURIComponent(q)}`);
  return Array.isArray(r.data) ? r.data : [];
}

export async function reverseLokasi(lat: number, lng: number): Promise<{ alamat: string; lat: number; lng: number }> {
  const r = await panggil<{ data: { alamat: string; lat: number; lng: number } }>(
    `/api/lokasi/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
  );
  return r.data;
}

export async function ambilAlamatSaya(): Promise<AlamatTersimpan[]> {
  if (!bacaToken()) return [];
  try {
    const r = await panggil<{ data: AlamatTersimpan[] }>("/api/lokasi/alamat");
    return Array.isArray(r.data) ? r.data : [];
  } catch {
    return [];
  }
}

export async function simpanAlamatBaru(d: DataAlamatBaru): Promise<AlamatTersimpan> {
  const r = await panggil<{ data: AlamatTersimpan }>("/api/lokasi/alamat", { method: "POST", body: d });
  return r.data;
}

export async function hapusAlamat(id: number): Promise<void> {
  await panggil(`/api/lokasi/alamat/${id}`, { method: "DELETE" });
}
