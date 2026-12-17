import { Link, useNavigate } from "react-router-dom";
import { useAkun } from "../context/AkunContext";
import { useKeranjang } from "../context/KeranjangContext";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import "./Halaman.css";

// Halaman Keranjang: daftar barang, ubah jumlah, hapus, subtotal, total.
export default function Keranjang() {
  useJudul("Keranjang");
  const { items, jumlahBarang, ubahJumlah, hapus, sisaStok } = useKeranjang();
  const { pengguna } = useAkun();
  const navigasi = useNavigate();
  const subtotal = items.reduce((s, i) => s + i.harga * i.jumlah, 0);

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <h1 className="halaman__judul">Keranjang</h1>
        <p className="halaman__script">{jumlahBarang > 0 ? `${jumlahBarang} barang siap dibawa pulang` : "masih kosong nih"}</p>

        {items.length === 0 ? (
          <div className="kartu kosong">
            <p>Keranjangmu masih kosong. Yuk, lihat-lihat koleksinya dulu.</p>
            <Link to="/koleksi" className="tombol-pink">Mulai belanja</Link>
          </div>
        ) : (
          <div className="keranjang">
            <ul className="keranjang__daftar">
              {items.map((i) => (
                <li key={i.id + i.ukuran} className="baris-k">
                  <Link to={`/produk/${i.id}`} className="baris-k__foto" aria-hidden="true" tabIndex={-1}>
                    <img src={i.gambar} alt="" />
                  </Link>
                  <div>
                    <p className="baris-k__nama"><Link to={`/produk/${i.id}`}>{i.nama}</Link></p>
                    <p className="baris-k__info">Ukuran {i.ukuran} · {formatRupiah(i.harga)}</p>
                    <div className="baris-k__kontrol">
                      <div className="stepper-jumlah">
                        <button type="button" aria-label={`Kurangi jumlah ${i.nama}`} onClick={() => ubahJumlah(i.id, i.ukuran, -1)}>−</button>
                        <span>{i.jumlah}</span>
                        {/* Tombol + mati kalau jumlah sudah sama dengan stok */}
                        <button type="button" aria-label={`Tambah jumlah ${i.nama}`} disabled={sisaStok(i.id, i.ukuran) <= 0} onClick={() => ubahJumlah(i.id, i.ukuran, 1)}>+</button>
                      </div>
                      {sisaStok(i.id, i.ukuran) <= 0 && <span className="baris-k__stok">Stok maksimal</span>}
                      <button type="button" className="baris-k__hapus" onClick={() => hapus(i.id, i.ukuran)}>Hapus</button>
                    </div>
                  </div>
                  <div className="baris-k__total">{formatRupiah(i.harga * i.jumlah)}</div>
                </li>
              ))}
            </ul>

            <aside className="kartu ringkasan" aria-label="Ringkasan belanja">
              <p className="halaman__label">Ringkasan</p>
              <div className="ringkasan__baris"><span>Subtotal ({jumlahBarang} barang)</span><span>{formatRupiah(subtotal)}</span></div>
              <div className="ringkasan__baris"><span>Ongkir</span><span>Gratis</span></div>
              <div className="ringkasan__total"><span>Total</span><strong>{formatRupiah(subtotal)}</strong></div>
              <button type="button" className="tombol-pink" onClick={() => navigasi(pengguna ? "/checkout" : "/masuk?ke=/checkout")}>{pengguna ? "Lanjut ke Pembayaran" : "Masuk untuk Checkout"}</button>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
