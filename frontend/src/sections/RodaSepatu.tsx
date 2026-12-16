import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PRODUK_SEPATU, UKURAN_SEPATU, stokUkuran } from "../data/produk";
import { formatRupiah } from "../data/format";
import { useKeranjang } from "../context/KeranjangContext";
import { pasangRoda, type KendaliRoda } from "./sepatu/fisikaRoda";
import { terbangKeKeranjang } from "../animations/keKeranjang";
import "./RodaSepatu.css";

/*
  Roda busur sepatu (bagian pertama section Sepatu).
  Kiri atas: penghitung, nama besar, harga, "Lihat detail". Kanan bawah: ukuran 40–46.
  Bawah: penggeser "Geser rodanya". Gerakan roda diatur sepatu/fisikaRoda.ts.
*/
const nomor = (n: number) => String(n).padStart(2, "0");

export default function RodaSepatu() {
  const rootRef = useRef<HTMLDivElement>(null);
  const kendaliRef = useRef<KendaliRoda | null>(null);
  const [aktif, setAktif] = useState(0);
  const [ukuran, setUkuran] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const [berhasil, setBerhasil] = useState(false); // tombol sedang menampilkan tanda berhasil
  const timerRef = useRef(0);
  const { tambah, items } = useKeranjang();
  const N = PRODUK_SEPATU.length;
  const p = PRODUK_SEPATU[aktif];

  useEffect(() => {
    const k = pasangRoda(rootRef.current!, {
      jumlah: N,
      onGanti: (i) => {
        setAktif(i);
        setPesan("");
        // Ukuran terpilih ternyata habis untuk sepatu ini -> lepas pilihannya
        setUkuran((u) => (u && stokUkuran(PRODUK_SEPATU[i].id, u) === 0 ? null : u));
      },
    });
    kendaliRef.current = k;
    return () => {
      k.bersihkan();
      clearTimeout(timerRef.current);
    };
  }, [N]);

  function masukKeranjang() {
    if (!ukuran) {
      setPesan("Pilih ukuran dulu, ya");
      return;
    }
    if (berhasil) return; // abaikan ketukan beruntun selama animasi
    // Ditolak karena stok? Keranjang sudah menampilkan pemberitahuan; tidak ada animasi berhasil
    if (tambah({ id: p.id, nama: p.nama, harga: p.harga, gambar: p.gambar, ukuran }) === 0) return;

    // Sepatu terdepan "terbang" ke angka KERANJANG di navbar
    const img = rootRef.current?.querySelector<HTMLImageElement>(`[data-sepatu="${aktif}"]`);
    if (img) terbangKeKeranjang(img);

    // Tombol berubah jadi tanda centang sebentar
    setBerhasil(true);
    setPesan("");
    clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setBerhasil(false), 1400);
  }

  // Berapa pasang sepatu ini (ukuran terpilih) yang sudah ada di keranjang
  const diKeranjang = items.find((i) => i.id === p.id && i.ukuran === ukuran)?.jumlah ?? 0;

  return (
    <div ref={rootRef} className="roda">
      {/* Info sepatu terdepan (kiri atas). key={aktif} -> animasi muncul diulang tiap ganti */}
      <div className="roda__info" key={aktif}>
        <p className="roda__hitung">
          <span>{nomor(aktif + 1)}</span> / {nomor(N)}
        </p>
        <h3 className="roda__nama">{p.nama}</h3>
        <p className="roda__harga">{formatRupiah(p.harga)}</p>
        {/* Membuka halaman Detail Produk sepatu ini */}
        <Link to={`/produk/${p.id}`} className="roda__detail">
          Lihat detail <span aria-hidden="true">→</span>
        </Link>
      </div>
      <span className="roda__sr" aria-live="polite">{`Sepatu ${aktif + 1} dari ${N}: ${p.nama}`}</span>

      {/* Panggung busur */}
      <div className="roda__panggung" data-el="panggung" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Roda sepatu — seret, scroll, atau pakai panah untuk memutar">
        {PRODUK_SEPATU.map((s, i) => (
          <span key={"b" + s.id} className="roda__bayangan" data-bayangan aria-hidden="true"></span>
        ))}
        {PRODUK_SEPATU.map((s, i) => (
          <img
            key={s.id}
            className="roda__sepatu"
            data-sepatu={i}
            src={s.gambar}
            alt={s.nama}
            draggable={false}
            decoding="async"
          />
        ))}
      </div>

      {/* Ukuran (kanan bawah) */}
      <div className="roda__beli">
        <p className="roda__label">Ukuran</p>
        <div className="roda__ukuran" role="group" aria-label="Ukuran sepatu">
          {UKURAN_SEPATU.map((u) => (
            <button
              key={u}
              type="button"
              className="roda__pil"
              aria-pressed={ukuran === u}
              // Ukuran habis untuk sepatu ini: dicoret & tidak bisa dipilih
              disabled={stokUkuran(p.id, u) === 0}
              title={stokUkuran(p.id, u) === 0 ? "Stok habis" : undefined}
              onClick={() => {
                setUkuran(u);
                setPesan("");
              }}
            >
              {u}
            </button>
          ))}
        </div>
        <button type="button" className={"roda__tombol" + (berhasil ? " is-berhasil" : "")} onClick={masukKeranjang} aria-disabled={berhasil}>
          {berhasil ? (
            <>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Berhasil masuk!
            </>
          ) : (
            "Masuk keranjang"
          )}
        </button>
        <p className="roda__pesan" aria-live="polite">
          {pesan ||
            (diKeranjang > 0 && (
              <>
                {diKeranjang} pasang ukuran {ukuran} di keranjang · <Link to="/keranjang">Lihat keranjang</Link>
              </>
            ))}
        </p>
      </div>

      {/* Penggeser roda (bawah) */}
      <div className="roda__geser">
        <span className="roda__tanda">01</span>
        <div
          className="roda__jalur"
          data-el="jalur"
          role="slider"
          tabIndex={0}
          aria-label="Geser rodanya"
          aria-valuemin={1}
          aria-valuemax={N}
          aria-valuenow={aktif + 1}
          aria-valuetext={`${aktif + 1}: ${p.nama}`}
        >
          {PRODUK_SEPATU.map((s, i) => (
            <span key={"t" + s.id} className="roda__titik" style={{ left: `${(i / (N - 1)) * 100}%` }} aria-hidden="true"></span>
          ))}
          <span className="roda__jempol" data-el="jempol" aria-hidden="true"></span>
        </div>
        <span className="roda__tanda">{nomor(N)}</span>
        <p className="roda__petunjuk">Geser rodanya</p>
      </div>
    </div>
  );
}
