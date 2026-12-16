import { Link } from "react-router-dom";
import { useFavorit } from "../context/FavoritContext";
import { cariProduk } from "../data/semuaProduk";
import { stokTotal, type Produk } from "../data/produk";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import TombolHati from "../components/TombolHati";
import { RatingKecil } from "../components/Bintang";
import { useRingkasanSemua } from "../hooks/useUlasan";
import "./Halaman.css";
import "./Akun.css";

/*
  Favorit (/favorit) — produk yang ditandai hati (wishlist), tersimpan di browser ini.
  Kartu memakai gaya yang sama dengan "Mungkin kamu suka" di Detail Produk.
*/
export default function Favorit() {
  useJudul("Favorit");
  const { ids } = useFavorit();
  const rating = useRingkasanSemua();
  const daftar = ids.map(cariProduk).filter((p): p is Produk => !!p);

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <p className="halaman__label">{daftar.length} barang disimpan</p>
        <h1 className="halaman__judul">Favorit</h1>
        <p className="halaman__script">yang bikin kamu lirik dua kali</p>

        {daftar.length === 0 ? (
          <div className="kartu kosong">
            <p>Belum ada favorit. Ketuk ikon hati di produk mana pun untuk menyimpannya di sini.</p>
            <Link to="/koleksi" className="tombol-pink">Lihat koleksi</Link>
          </div>
        ) : (
          <ul className="favorit-grid">
            {daftar.map((p) => {
              const habis = stokTotal(p) === 0;
              return (
                <li key={p.id}>
                  <Link to={`/produk/${p.id}`} className={"terkait__kartu" + (habis ? " is-habis" : "")}>
                    <span className="terkait__foto">
                      <img src={p.gambar} alt="" loading="lazy" />
                      {habis && <span className="detail__cap">Stok habis</span>}
                    </span>
                    <span className="terkait__nama">{p.nama}</span>
                    <span className="terkait__harga">{formatRupiah(p.harga)}</span>
                    {rating.get(p.id) && <RatingKecil rata={rating.get(p.id)!.rata} jumlah={rating.get(p.id)!.jumlah} />}
                  </Link>
                  <TombolHati id={p.id} nama={p.nama} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
