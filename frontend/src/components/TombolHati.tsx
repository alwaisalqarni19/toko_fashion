import { useFavorit } from "../context/FavoritContext";
import "./TombolHati.css";

/*
  Tombol hati (wishlist). Dipakai di kartu rak Koleksi, Detail Produk, dan halaman Favorit.
  Klik = tambah/buang dari Favorit. Saat ditambahkan, hati "berdetak" sekali.
*/
type Props = { id: string; nama: string; besar?: boolean };

export default function TombolHati({ id, nama, besar = false }: Props) {
  const { adaDi, saklar } = useFavorit();
  const aktif = adaDi(id);

  return (
    <button
      type="button"
      className={"tombol-hati" + (aktif ? " is-aktif" : "") + (besar ? " is-besar" : "")}
      aria-pressed={aktif}
      aria-label={aktif ? `Hapus ${nama} dari favorit` : `Simpan ${nama} ke favorit`}
      title={aktif ? "Hapus dari favorit" : "Simpan ke favorit"}
      onClick={(e) => {
        // Tombol ini ada di atas tautan kartu produk: jangan ikut membuka halaman produk
        e.preventDefault();
        e.stopPropagation();
        saklar(id);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.3 4.6 13a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9A4.6 4.6 0 0 1 19.4 13L12 20.3Z" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
