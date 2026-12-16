/*
  Data "Cerita" (story ala Instagram) di bagian paling bawah Beranda.
  Video & sampul ada di public/video/ (lokal, tanpa server luar). Teks "AISANCE" sudah menempel
  di dalam video; kalau brand berganti, videonya perlu dibuat ulang.
*/

export type Cerita = {
  id: string;
  judul: string; // label di bawah lingkaran
  video: string;
  poster: string; // sampul lingkaran (juga poster video)
  rasio: "9/16" | "4/5";
  tautan: { teks: string; ke: string }; // ajakan di bawah penampil (pakai react-router)
};

export const DAFTAR_CERITA: Cerita[] = [
  {
    id: "promo",
    judul: "Koleksi Baru",
    video: "/video/aisance-promo.mp4",
    poster: "/video/cover-promo.jpg",
    rasio: "9/16",
    tautan: { teks: "Belanja sekarang", ke: "/koleksi" },
  },
  {
    id: "lookbook",
    judul: "Lookbook",
    video: "/video/aisance-lookbook.mp4",
    poster: "/video/cover-lookbook.jpg",
    rasio: "4/5",
    tautan: { teks: "Belanja sekarang", ke: "/koleksi" },
  },
  {
    id: "pria",
    judul: "Koleksi Pria",
    video: "/video/aisance-pria.mp4",
    poster: "/video/cover-pria.jpg",
    rasio: "9/16",
    tautan: { teks: "Belanja sekarang", ke: "/koleksi" },
  },
];

// ---------- Status "sudah dilihat" (localStorage "cerita-dilihat") ----------
const KUNCI = "cerita-dilihat";

export function bacaDilihat(): string[] {
  try {
    const t = localStorage.getItem(KUNCI);
    return t ? (JSON.parse(t) as string[]) : [];
  } catch {
    return [];
  }
}

export function tandaiDilihat(id: string): string[] {
  const baru = [...new Set([...bacaDilihat(), id])];
  try {
    localStorage.setItem(KUNCI, JSON.stringify(baru));
  } catch {
    // penyimpanan diblokir: status hanya berlaku selama halaman terbuka
  }
  return baru;
}
