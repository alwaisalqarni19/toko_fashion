import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Etalase from "../components/Etalase";
import type { Produk } from "../data/produk";
import { semuaProduk } from "../data/semuaProduk";
import { useVersiKatalog } from "../data/katalog";
import {
  RENTANG_HARGA, PILIHAN_URUT, bacaSaringan, tulisSaringan, saringProduk, jumlahAktif, urutkanUkuran,
  type Saringan, type Urut,
} from "../data/saring";
import { kurangiGerak } from "../animations/scroll";
import { useJudul } from "../hooks/useJudul";
import "./Halaman.css"; // tombol & pil bersama (pil-pilih, tombol-pink)
import "./Rak.css";

/*
  Halaman Koleksi (/koleksi) — semua produk dipajang di rak, dipisah per section/kategori.
  Urutan mengikuti Beranda: Lookbook (Hero), Wanita, Pria, Streetwear, Sepatu, Tas.
  - Filter (kata kunci, kategori, harga, ukuran) & urutan disimpan di alamat halaman (lihat data/saring.ts).
  - Rak tanpa hasil disembunyikan. Tombol Acak & kerapatan kolom tetap ada di tiap rak.
  - Tab rak menempel saat di-scroll dan menandai rak yang sedang dilihat.
*/

// Foto sneakers Intro Pria (latar putih) membawa bayangan sendiri di bawah sepatu
const BAYANGAN_SENDIRI = new Set(["p-sneakers-krem", "p-sneakers-kulit-putih", "p-sneakers-hitam"]);

type Rak = {
  id: string; // id section, mis. "rak-sepatu"
  rak: NonNullable<Produk["rak"]>; // nilai `rak` produk di katalog
  tab: string;
  eyebrow: string;
  judul: string;
  rasio: string;
  berbingkai?: boolean;
};

// Data tampilan tiap rak. Isinya diambil dari katalog bersama (produk aktif dengan `rak` yang sama),
// jadi produk yang ditambah admin langsung muncul di rak yang dipilih.
const DAFTAR_RAK: Rak[] = [
  { id: "rak-lookbook", rak: "lookbook", tab: "Lookbook", eyebrow: "Dari lookbook di beranda", judul: "Semua yang dipakai di look", rasio: "1 / 1", berbingkai: true },
  { id: "rak-wanita", rak: "wanita", tab: "Wanita", eyebrow: "Rak wanita", judul: "Blazer, trench, dan gaun", rasio: "3 / 4" },
  { id: "rak-pria", rak: "pria", tab: "Pria", eyebrow: "Rak pria", judul: "Atasan andalan tiap hari", rasio: "3 / 4" },
  { id: "rak-streetwear", rak: "streetwear", tab: "Streetwear", eyebrow: "Rak streetwear", judul: "Tebal, longgar, awet", rasio: "3 / 4" },
  { id: "rak-sepatu", rak: "sepatu", tab: "Sepatu", eyebrow: "Rak sepatu", judul: "Satu tempat untuk setiap pasang", rasio: "4 / 3" },
  { id: "rak-tas", rak: "tas", tab: "Tas", eyebrow: "Rak tas", judul: "Tas untuk semua urusan", rasio: "3 / 4" },
  { id: "rak-kacamata", rak: "kacamata", tab: "Kacamata", eyebrow: "Rak kacamata", judul: "Bingkai, lensa, dan pelengkapnya", rasio: "1 / 1" },
];

// Saklar: tambah kalau belum ada, buang kalau sudah ada
const saklar = (daftar: string[], nilai: string) =>
  daftar.includes(nilai) ? daftar.filter((x) => x !== nilai) : [...daftar, nilai];

export default function HalamanRak() {
  useJudul("Koleksi", "Semua produk dipajang per rak: lookbook, wanita, pria, streetwear, sepatu, tas, dan kacamata.");
  const [sp, setSp] = useSearchParams();
  const kunciSp = sp.toString();
  const s = useMemo(() => bacaSaringan(new URLSearchParams(kunciSp)), [kunciSp]);
  const [panelHp, setPanelHp] = useState(false); // panel filter di HP terbuka/tertutup

  function ubah(baru: Partial<Saringan>) {
    setSp(tulisSaringan({ ...s, ...baru }), { replace: true });
  }
  const reset = () => setSp(new URLSearchParams(), { replace: true });

  // Isi rak dari katalog (dihitung ulang bila admin mengubah katalog)
  const versi = useVersiKatalog();
  const isiRak = useMemo(() => {
    const semua = semuaProduk();
    return DAFTAR_RAK.map((r) => ({ ...r, produk: semua.filter((p) => p.rak === r.rak) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versi]);
  const TOTAL = isiRak.reduce((n, r) => n + r.produk.length, 0);
  // Semua ukuran yang ada di koleksi (untuk pilihan filter ukuran)
  const SEMUA_UKURAN = useMemo(() => urutkanUkuran([...new Set(isiRak.flatMap((r) => r.produk.flatMap((p) => p.ukuran)))]), [isiRak]);

  // Hasil per rak (tanpa melihat filter kategori) -> dipakai untuk angka di pilihan kategori
  const perRak = useMemo(() => isiRak.map((r) => ({ ...r, hasil: saringProduk(r.produk, s) })), [isiRak, s]);
  // Rak yang ditampilkan: punya hasil dan (kalau kategori dipilih) termasuk kategori itu
  const rakTampil = perRak.filter((r) => r.hasil.length > 0 && (s.kategori.length === 0 || s.kategori.includes(r.id)));
  const jumlahHasil = rakTampil.reduce((n, r) => n + r.hasil.length, 0);
  const aktifFilter = jumlahAktif(s);
  const [aktif, setAktif] = useState(DAFTAR_RAK[0].id);
  const idTampil = rakTampil.map((r) => r.id).join(",");

  // Tandai tab rak yang sedang ada di tengah layar (dipasang ulang bila rak yang tampil berubah)
  useEffect(() => {
    const io = new IntersectionObserver(
      (entri) => {
        for (const e of entri) if (e.isIntersecting) setAktif(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    idTampil.split(",").forEach((id) => {
      const el = id && document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [idTampil]);

  // Buka langsung rak tertentu lewat /koleksi#rak-sepatu
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    // Tunggu font selesai dimuat (tinggi judul bisa berubah), baru scroll
    let batal = false;
    document.fonts.ready.then(() =>
      requestAnimationFrame(() => {
        if (!batal) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
      })
    );
    return () => {
      batal = true;
    };
  }, []);

  function keRak(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: kurangiGerak() ? "auto" : "smooth" });
    // Pertahankan filter di alamat; history.state milik router ikut dibawa
    history.replaceState(history.state, "", location.pathname + location.search + "#" + id);
  }

  return (
    <main className="halaman-rak">
      <header className="halaman-rak__kepala">
        <p className="halaman-rak__eyebrow">{TOTAL} barang di {DAFTAR_RAK.length} rak</p>
        <h1 className="halaman-rak__judul">Koleksi</h1>
        <p className="halaman-rak__script">semua rak di satu tempat</p>
      </header>

      {/* ---------- Filter & urutan ---------- */}
      <section className={"saring" + (panelHp ? " is-terbuka" : "")} aria-label="Filter dan urutan">
        <div className="saring__atas">
          <button type="button" className="saring__toggle" aria-expanded={panelHp} aria-controls="saring-panel" onClick={() => setPanelHp((b) => !b)}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="16" cy="7" r="2.2" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="10" cy="17" r="2.2" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            Filter
            {aktifFilter > 0 && <span className="saring__lencana">{aktifFilter}</span>}
          </button>

          <p className="saring__jumlah" role="status">
            {aktifFilter > 0 ? (
              <><strong>{jumlahHasil}</strong> dari {TOTAL} barang</>
            ) : (
              <><strong>{TOTAL}</strong> barang</>
            )}
          </p>

          {aktifFilter > 0 && (
            <button type="button" className="saring__reset" onClick={reset}>
              Reset filter
            </button>
          )}

          <label className="saring__urut">
            <span>Urutkan</span>
            <select value={s.urut} onChange={(e) => ubah({ urut: e.target.value as Urut })}>
              {PILIHAN_URUT.map((u) => (
                <option key={u.kunci} value={u.kunci}>{u.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="saring__panel" id="saring-panel">
          {/* Kata kunci (juga terisi dari kotak cari di Navbar: /koleksi?q=...) */}
          <div className="saring__grup">
            <p className="saring__label">Cari</p>
            <div className="saring__cari">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="7" stroke="currentColor" strokeWidth="1.8" />
                <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <input type="search" value={s.q} onChange={(e) => ubah({ q: e.target.value })} placeholder="Nama atau kategori…" aria-label="Cari di koleksi" />
              {s.q && (
                <button type="button" onClick={() => ubah({ q: "" })} aria-label="Hapus kata kunci">×</button>
              )}
            </div>
          </div>

          <div className="saring__grup">
            <p className="saring__label">Kategori</p>
            <div className="saring__pil">
              {perRak.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="pil-pilih"
                  aria-pressed={s.kategori.includes(r.id)}
                  disabled={r.hasil.length === 0 && !s.kategori.includes(r.id)}
                  onClick={() => ubah({ kategori: saklar(s.kategori, r.id) })}
                >
                  {r.tab} <span>{r.hasil.length}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="saring__grup">
            <p className="saring__label">Harga</p>
            <div className="saring__pil">
              {RENTANG_HARGA.map((h) => (
                <button
                  key={h.kunci}
                  type="button"
                  className="pil-pilih"
                  aria-pressed={s.harga === h.kunci}
                  onClick={() => ubah({ harga: s.harga === h.kunci ? "" : h.kunci })}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="saring__grup">
            <p className="saring__label">Ukuran</p>
            <div className="saring__pil">
              {SEMUA_UKURAN.map((u) => (
                <button
                  key={u}
                  type="button"
                  className="pil-pilih"
                  aria-pressed={s.ukuran.includes(u)}
                  onClick={() => ubah({ ukuran: saklar(s.ukuran, u) })}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Tombol penutup panel (hanya di HP) */}
          <button type="button" className="saring__lihat tombol-pink" onClick={() => setPanelHp(false)}>
            Lihat {jumlahHasil} barang
          </button>
        </div>
      </section>

      {rakTampil.length === 0 ? (
        <div className="saring__kosong" role="status">
          <p className="saring__kosong-judul">Tidak ada barang yang cocok</p>
          <p>Coba kurangi filter, atau ganti kata kuncinya.</p>
          <button type="button" className="tombol-pink" onClick={reset}>Reset filter</button>
        </div>
      ) : (
        <>
          {/* Tab rak (menempel di bawah navbar) */}
          <nav className="halaman-rak__tab" aria-label="Pilih rak">
            {rakTampil.map((r) => (
              <button key={r.id} type="button" aria-current={aktif === r.id ? "true" : undefined} onClick={() => keRak(r.id)}>
                {r.tab}
                <span>{r.hasil.length}</span>
              </button>
            ))}
          </nav>

          {rakTampil.map((r) => (
            <Etalase
              key={r.id}
              id={r.id}
              eyebrow={r.eyebrow}
              judul={r.judul}
              produk={r.hasil}
              rasio={r.rasio}
              berbingkai={r.berbingkai}
              bayanganSendiri={BAYANGAN_SENDIRI}
            />
          ))}
        </>
      )}
    </main>
  );
}
