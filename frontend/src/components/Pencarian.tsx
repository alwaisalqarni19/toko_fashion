import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cariDiToko, normalisasi, SARAN_CARI } from "../data/cari";
import { NAMA_KATEGORI } from "../data/semuaProduk";
import { formatRupiah } from "../data/format";
import "./Pencarian.css";

/*
  Panel pencarian seluruh toko (dibuka dari ikon kaca pembesar di Navbar).
  - Hasil muncul sambil mengetik (nama & kategori, aturan di src/data/cari.ts).
  - Panah atas/bawah memilih hasil, Enter membukanya, Esc menutup panel.
  - "Lihat semua hasil" membuka halaman Koleksi dengan kata yang sama (?q=...).
*/

const MAKS_TAMPIL = 8;

type Props = { tutup: () => void };

// Tebalkan bagian nama yang cocok dengan kata pertama yang diketik
function Sorot({ teks, kueri }: { teks: string; kueri: string }) {
  const kata = normalisasi(kueri).split(" ")[0];
  const i = kata ? teks.toLowerCase().indexOf(kata) : -1;
  if (i < 0) return <>{teks}</>;
  return (
    <>
      {teks.slice(0, i)}
      <mark>{teks.slice(i, i + kata.length)}</mark>
      {teks.slice(i + kata.length)}
    </>
  );
}

export default function Pencarian({ tutup }: Props) {
  const [kueri, setKueri] = useState("");
  const [pilih, setPilih] = useState(0); // hasil yang disorot keyboard
  const inputRef = useRef<HTMLInputElement>(null);
  const navigasi = useNavigate();

  const hasil = useMemo(() => cariDiToko(kueri), [kueri]);
  const tampil = hasil.slice(0, MAKS_TAMPIL);
  const adaKueri = normalisasi(kueri) !== "";

  // Fokus ke kotak cari saat dibuka; kunci scroll halaman selama panel terbuka
  useEffect(() => {
    inputRef.current?.focus();
    const lama = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = lama;
    };
  }, []);

  function keHalamanKoleksi() {
    tutup();
    navigasi(`/koleksi?q=${encodeURIComponent(kueri.trim())}`);
  }

  function tombolKeyboard(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      tutup();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setPilih((p) => Math.min(p + 1, tampil.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setPilih((p) => Math.max(p - 1, 0));
    } else if (e.key === "Enter" && tampil[pilih]) {
      tutup();
      navigasi(`/produk/${tampil[pilih].id}`);
    }
  }

  return (
    <div className="cari" role="dialog" aria-modal="true" aria-label="Cari produk">
      {/* Latar gelap: klik untuk menutup */}
      <button type="button" className="cari__latar" aria-label="Tutup pencarian" onClick={tutup} tabIndex={-1} />

      <div className="cari__panel">
        <div className="cari__kotak">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7" stroke="currentColor" strokeWidth="1.8" />
            <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={kueri}
            onChange={(e) => {
              setKueri(e.target.value);
              setPilih(0);
            }}
            onKeyDown={tombolKeyboard}
            placeholder="Cari baju, sepatu, tas…"
            aria-label="Cari produk"
            aria-controls="cari-hasil"
            aria-activedescendant={tampil[pilih] ? `cari-${tampil[pilih].id}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="button" className="cari__tutup" onClick={tutup}>
            Tutup <kbd>Esc</kbd>
          </button>
        </div>

        {!adaKueri ? (
          // Belum mengetik: tampilkan saran kata
          <div className="cari__saran">
            <p>Coba cari</p>
            <div>
              {SARAN_CARI.map((s) => (
                <button key={s} type="button" onClick={() => { setKueri(s); inputRef.current?.focus(); }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : hasil.length === 0 ? (
          <div className="cari__kosong" role="status">
            <p className="cari__kosong-judul">Tidak ada hasil</p>
            <p>Tidak ada produk yang cocok dengan “{kueri.trim()}”. Coba kata lain, misalnya “hoodie” atau “tas”.</p>
          </div>
        ) : (
          <>
            <p className="cari__jumlah" role="status">
              {hasil.length} produk cocok dengan “{kueri.trim()}”
            </p>
            <ul className="cari__hasil" id="cari-hasil" role="listbox" aria-label="Hasil pencarian">
              {tampil.map((p, i) => (
                <li key={p.id} id={`cari-${p.id}`} role="option" aria-selected={i === pilih}>
                  <Link to={`/produk/${p.id}`} className={i === pilih ? "is-pilih" : ""} onClick={tutup} onMouseEnter={() => setPilih(i)}>
                    <span className="cari__foto"><img src={p.gambar} alt="" loading="lazy" /></span>
                    <span className="cari__info">
                      <span className="cari__nama"><Sorot teks={p.nama} kueri={kueri} /></span>
                      <span className="cari__kategori">{NAMA_KATEGORI[p.kategori]}</span>
                    </span>
                    <span className="cari__harga">{formatRupiah(p.harga)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" className="cari__semua" onClick={keHalamanKoleksi}>
              Lihat semua {hasil.length} hasil di Koleksi <span aria-hidden="true">→</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
