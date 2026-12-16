import { useEffect } from "react";
import { NAMA_TOKO, SLOGAN } from "../data/toko";

/*
  useJudul — mengatur judul tab dan meta deskripsi untuk halaman yang sedang dibuka.
  Contoh: useJudul("Keranjang") -> tab bertuliskan "Keranjang | AISANCE".
  Tanpa judul (Beranda) -> "AISANCE — <slogan>".
*/
const DESKRIPSI_DASAR = `${NAMA_TOKO}: ${SLOGAN} Lihat koleksi wanita, pria, streetwear, sepatu, dan tas.`;

export function useJudul(judul?: string, deskripsi?: string) {
  useEffect(() => {
    document.title = judul ? `${judul} | ${NAMA_TOKO}` : `${NAMA_TOKO} — ${SLOGAN}`;

    // Meta deskripsi: buat sekali kalau belum ada, lalu isi sesuai halaman
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = deskripsi || DESKRIPSI_DASAR;
  }, [judul, deskripsi]);
}
