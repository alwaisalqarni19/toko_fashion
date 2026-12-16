import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { cariProduk, produkTerkait, NAMA_KATEGORI } from "../data/semuaProduk";
import { stokUkuran, stokTotal, type Produk } from "../data/produk";
import { formatRupiah } from "../data/format";
import { useKeranjang } from "../context/KeranjangContext";
import { useJudul } from "../hooks/useJudul";
import PanduanUkuran from "../components/PanduanUkuran";
import TombolHati from "../components/TombolHati";
import { RatingKecil } from "../components/Bintang";
import UlasanProduk from "../komponen/ulasan/UlasanProduk";
import { useRingkasanSemua } from "../hooks/useUlasan";
import "./Halaman.css";

/*
  Halaman Detail Produk: foto, nama, harga, pilihan ukuran, jumlah, tombol masuk keranjang,
  panduan ukuran (modal), ulasan pembeli (komponen/ulasan), dan "Mungkin kamu suka" (4 produk dari kategori yang sama).
  Stok per ukuran dari data/produk.ts:
  - ukuran yang habis dicoret & tidak bisa dipilih
  - semua ukuran habis -> tombol jadi "Stok habis"
  - jumlah tidak bisa melebihi sisa stok (stok dikurangi yang sudah di keranjang)
*/

const BATAS_STOK_TIPIS = 3; // sisa segini atau kurang -> tampil "Sisa n"

// Pembungkus: key={id} -> pindah ke produk lain (mis. dari "Mungkin kamu suka") = mulai dari awal lagi
export default function DetailProduk() {
  const { id } = useParams();
  return <IsiDetail key={id} id={id} />;
}

function IsiDetail({ id }: { id?: string }) {
  const produk = cariProduk(id);
  useJudul(
    produk ? produk.nama : "Produk tidak ditemukan",
    produk ? `${produk.nama}, ${formatRupiah(produk.harga)}. ${produk.deskripsi}` : undefined
  );
  const navigasi = useNavigate();
  // Komponen ikut digambar ulang tiap isi keranjang berubah, jadi sisaStok selalu terbaru
  const { tambah, sisaStok } = useKeranjang();

  // Ukuran yang masih ada stoknya; kalau cuma satu (mis. tas), langsung terpilih
  const tersedia = produk ? produk.ukuran.filter((u) => stokUkuran(produk.id, u) > 0) : [];
  const [ukuran, setUkuran] = useState<string | null>(produk && produk.ukuran.length === 1 && tersedia.length === 1 ? tersedia[0] : null);
  const [jumlah, setJumlah] = useState(1);
  const [pesan, setPesan] = useState<"" | "pilih" | "masuk">("");
  const [jumlahMasuk, setJumlahMasuk] = useState(0);
  const [panduan, setPanduan] = useState(false);
  const rating = useRingkasanSemua();

  // Kembali ke halaman sebelumnya; kalau dibuka langsung, ke Beranda
  const kembali = () => (window.history.length > 1 ? navigasi(-1) : navigasi("/"));

  if (!produk) {
    return (
      <main className="halaman">
        <div className="halaman__isi kosong">
          <h1 className="halaman__judul">Produk tidak ditemukan</h1>
          <p>Mungkin tautannya salah atau produknya sudah tidak ada.</p>
          <Link to="/" className="tombol-pink">Kembali ke Beranda</Link>
        </div>
      </main>
    );
  }

  const habisSemua = tersedia.length === 0;
  // Sisa yang masih bisa dimasukkan untuk ukuran terpilih
  const sisa = ukuran ? sisaStok(produk.id, ukuran) : 0;
  const maksJumlah = ukuran ? Math.max(1, Math.min(10, sisa)) : 10;
  // Panduan hanya punya tabel baju & sepatu, jadi kacamata (Sempit/Sedang/Lebar) tidak ditampilkan
  const adaPanduan = !produk.ukuran.includes("Satu ukuran") && !produk.ukuran.includes("Sedang");
  const jenisPanduan = produk.ukuran.some((u) => /^\d+$/.test(u)) ? "sepatu" : "baju";

  function pilihUkuran(u: string) {
    setUkuran(u);
    setPesan("");
    // Jumlah dipotong kalau melebihi sisa stok ukuran baru
    setJumlah((j) => Math.max(1, Math.min(j, sisaStok(produk!.id, u))));
  }

  function masukKeranjang() {
    if (!produk || habisSemua) return;
    if (!ukuran) {
      setPesan("pilih");
      return;
    }
    // Keranjang memotong jumlah sesuai stok dan memberi tahu bila ada yang tidak masuk
    const masuk = tambah({ id: produk.id, nama: produk.nama, harga: produk.harga, gambar: produk.gambar, ukuran }, jumlah);
    setJumlahMasuk(masuk);
    setPesan(masuk > 0 ? "masuk" : "");
    setJumlah(1);
  }

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <button type="button" className="halaman__kembali" onClick={kembali}>← Kembali</button>

        <div className="detail">
          <div className={"detail__foto" + (habisSemua ? " is-habis" : "")}>
            <img src={produk.gambar} alt={produk.nama} />
            {habisSemua && <span className="detail__cap">Stok habis</span>}
          </div>

          <div>
            <p className="halaman__label">{NAMA_KATEGORI[produk.kategori]}</p>
            <h1 className="detail__nama">{produk.nama}</h1>
            <p className="detail__harga">{formatRupiah(produk.harga)}</p>
            {/* Rating kecil di bawah harga; klik = lompat ke ulasan */}
            {rating.get(produk.id) && (
              <a href="#ulasan-judul" className="detail__rating">
                <RatingKecil rata={rating.get(produk.id)!.rata} jumlah={rating.get(produk.id)!.jumlah} />
                <span>Baca ulasan</span>
              </a>
            )}
            <p className="detail__deskripsi">{produk.deskripsi}</p>

            <div className="detail__blok">
              <div className="detail__baris-label">
                <p className="halaman__label">Ukuran</p>
                {adaPanduan && (
                  <button type="button" className="detail__panduan" onClick={() => setPanduan(true)}>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect x="2.5" y="7.5" width="19" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M6.5 7.5v3M10 7.5v4.5M13.5 7.5v3M17 7.5v4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    Panduan ukuran
                  </button>
                )}
              </div>
              <div className="detail__pilihan" role="group" aria-label="Ukuran">
                {produk.ukuran.map((u) => {
                  const habis = stokUkuran(produk.id, u) === 0;
                  return (
                    <button
                      key={u}
                      type="button"
                      className="pil-pilih"
                      aria-pressed={ukuran === u}
                      disabled={habis}
                      title={habis ? "Stok habis" : undefined}
                      aria-label={habis ? `${u}, stok habis` : u}
                      onClick={() => pilihUkuran(u)}
                    >
                      {u}
                    </button>
                  );
                })}
              </div>
              {/* Info stok ukuran terpilih */}
              {ukuran && stokUkuran(produk.id, ukuran) <= BATAS_STOK_TIPIS && (
                <p className="detail__stok">Sisa {stokUkuran(produk.id, ukuran)} untuk ukuran {ukuran}. Jangan sampai kehabisan!</p>
              )}
            </div>

            {!habisSemua && (
              <div className="detail__blok">
                <p className="halaman__label">Jumlah</p>
                <div className="stepper-jumlah">
                  <button type="button" aria-label="Kurangi jumlah" onClick={() => setJumlah(Math.max(1, jumlah - 1))}>−</button>
                  <span aria-live="polite">{jumlah}</span>
                  <button type="button" aria-label="Tambah jumlah" disabled={jumlah >= maksJumlah} onClick={() => setJumlah(Math.min(maksJumlah, jumlah + 1))}>+</button>
                </div>
              </div>
            )}

            <div className="detail__aksi">
              {habisSemua ? (
                <button type="button" className="tombol-pink" disabled>Stok habis</button>
              ) : (
                <button type="button" className="tombol-pink" onClick={masukKeranjang} disabled={!!ukuran && sisa <= 0}>
                  {ukuran && sisa <= 0 ? "Semua sudah di keranjang" : "Masuk keranjang"}
                </button>
              )}
              <Link to="/keranjang" className="tombol-garis">Lihat keranjang</Link>
              <TombolHati id={produk.id} nama={produk.nama} besar />
            </div>
            <p className="detail__pesan" aria-live="polite">
              {habisSemua && "Semua ukuran sedang habis. Lihat produk serupa di bawah, ya."}
              {pesan === "pilih" && "Pilih ukuran dulu, ya."}
              {pesan === "masuk" && (
                <>
                  {jumlahMasuk} barang masuk keranjang (ukuran {ukuran}). <Link to="/keranjang">Lihat keranjang →</Link>
                </>
              )}
            </p>
          </div>
        </div>

        <UlasanProduk produkId={produk.id} />

        <ProdukTerkait produk={produk} />
      </div>

      {panduan && <PanduanUkuran awal={jenisPanduan} ukuranDipilih={ukuran} tutup={() => setPanduan(false)} />}
    </main>
  );
}

// "Mungkin kamu suka": 4 produk dari kategori yang sama
function ProdukTerkait({ produk }: { produk: Produk }) {
  const daftar = produkTerkait(produk);
  const rating = useRingkasanSemua();
  if (daftar.length === 0) return null;
  return (
    <section className="terkait" aria-labelledby="terkait-judul">
      <p className="halaman__label">Masih dari {NAMA_KATEGORI[produk.kategori]}</p>
      <h2 className="terkait__judul" id="terkait-judul">Mungkin kamu suka</h2>
      <ul className="terkait__daftar">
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
