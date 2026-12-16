import { useEffect, useRef } from "react";
import { NAMA_TOKO } from "../data/toko";
import { useKeranjang } from "../context/KeranjangContext";
import { useStatusPerangkat } from "../hooks/useStatusPerangkat";
import { pasangHero } from "./hero/interaksiHero";
import "./Hero.css";

/*
  Section 1 — Hero. Port dari referensi/1 ("NOWHERE — Stay out of the loop").
  Markup di bawah sama dengan HTML aslinya (teks sudah bahasa Indonesia).
  Semua perilaku (cincin, Grid, fokus, struk, laci, dll.) dipasang oleh
  pasangHero() di hero/interaksiHero.ts setelah elemen ada di halaman.
  Elemen yang dipakai JavaScript ditandai dengan atribut data-el.
*/
export default function Hero() {
  const deckRef = useRef<HTMLElement>(null);
  const { tambah, jumlahBarang } = useKeranjang();
  const { barSinyal, teksSinyal, persenBaterai, sedangMengisi } = useStatusPerangkat();
  const lebarBaterai = persenBaterai ?? 100;
  const bateraiRendah = persenBaterai !== null && persenBaterai <= 20 && !sedangMengisi;
  const labelBaterai =
    persenBaterai !== null
      ? `Baterai ${persenBaterai}%${sedangMengisi ? ", sedang mengisi" : ""}`
      : "Status baterai";

  // Simpan nilai terbaru di ref, supaya efek cukup dijalankan sekali
  const tambahRef = useRef(tambah);
  tambahRef.current = tambah;
  const jumlahRef = useRef(jumlahBarang);
  jumlahRef.current = jumlahBarang;

  useEffect(() => {
    const bersihkan = pasangHero(deckRef.current!, {
      jumlahAwal: jumlahRef.current,
      tambahKeKeranjang: (b) => tambahRef.current(b),
    });
    return bersihkan;
  }, []);

  return (
    <section ref={deckRef} id="beranda" className="hero deck" aria-labelledby="hero-judul">
      {/* Status bar */}
      <header className="bar">
        <span className="stat cap" data-el="clock" aria-hidden="true">06:00</span>
        <span className="stat stat--signal cap" aria-label={`Status jaringan: ${teksSinyal}`}>
          <span className="signal" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <i key={n} className={n <= barSinyal ? "is-on" : undefined}></i>
            ))}
          </span>
          <span className="stat__txt">{teksSinyal}</span>
        </span>
        <a className="brand" href="#" aria-label={`Beranda ${NAMA_TOKO}`}>{NAMA_TOKO}<i>®</i></a>
        <span
          className={`stat stat--battery cap${sedangMengisi ? " is-charging" : ""}${bateraiRendah ? " is-low" : ""}`}
          aria-label={labelBaterai}
        >
          <span className="batt" aria-hidden="true">
            <span style={{ width: `${lebarBaterai}%` }}></span>
          </span>
          {sedangMengisi && (
            <svg className="batt__bolt" viewBox="0 0 12 16" aria-hidden="true">
              <path d="M7.2 0.5 1 9h4.3L4.4 15.5 11 7H6.7z" fill="currentColor" />
            </svg>
          )}
          {persenBaterai !== null && <span>{persenBaterai}%</span>}
        </span>
      </header>

      <div className="deck__intro">
        <h1 id="hero-judul"><span>Santai,</span> <span><i>tetap gaya.</i></span></h1>
        <p><span>Vol. 01. Sembilan look buat hari-hari santai.</span> <span>Putar lingkarannya, pilih look favoritmu, lalu ketuk titik untuk lihat itemnya.</span></p>
      </div>

      {/* Panggung cincin */}
      <div className="deck__stage" data-el="stage" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Daftar look — pakai panah kiri/kanan untuk memutar, Enter untuk membuka">
        <span className="loop__ring" data-el="loopRing" aria-hidden="true"></span>
        {/* Judul di tengah cincin: kata-kata & gaya pilihan pemilik (judul raksasa + script pink) */}
        <div className="loop" aria-hidden="true">
          <p className="loop__t">
            SANTAI
            <span className="loop__script">tetap gaya</span>
          </p>
        </div>
        <div className="deck__crowd" data-el="crowd"></div>
        <div className="deck__labels" data-el="labels" aria-hidden="true"></div>
        <span className="deck__glint" aria-hidden="true"></span>
        <span className="follow" data-el="follow" aria-hidden="true">
          <span className="follow__in">
            <b className="f-drag">Geser</b>
            <b className="f-view">Lihat</b>
          </span>
        </span>
        <span className="deck__live" data-el="live" aria-live="polite"></span>
      </div>

      {/* Dock bawah */}
      <div className="dock">
        <div className="dock__now" data-el="now">
          <div className="dock__count">
            <span className="cap"><span data-el="nowIdx">01</span> / <span data-el="nowTotal">09</span></span>
            <button className="auto" data-el="auto" type="button" aria-label="Putar otomatis" aria-pressed="true">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <g className="i-pause"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" /></g>
                <g className="i-play"><path d="M7 4.5v15l12.5-7.5z" /></g>
              </svg>
            </button>
          </div>
          <p className="dock__name" data-el="nowName"></p>
        </div>
        <ul className="dock__pieces" data-el="pieces" aria-label="Item di look ini"></ul>
        <button className="dock__shop" data-el="shop" type="button" aria-label="Belanja look ini">
          <span className="cap">Belanja look ini</span>
          <span className="dock__dot" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M12 4v16M4 12h16" /></svg>
          </span>
        </button>
      </div>

      {/* Kontrol samping */}
      <a className="deck__qr" href="#" aria-label={`Kode ${NAMA_TOKO}`}>
        <svg data-el="qr" viewBox="0 0 25 25" shapeRendering="crispEdges" aria-hidden="true"></svg>
      </a>
      <button className="deck__looksbtn pill" data-el="drawerBtn" type="button" aria-expanded="false" aria-controls="hero-laci">Look</button>
      <div className="deck__view" role="group" aria-label="Tampilan">
        <button className="deck__vbtn" type="button" data-v="ring" aria-pressed="true">Lingkar</button>
        <button className="deck__vbtn" type="button" data-v="grid" aria-pressed="false">Grid</button>
      </div>

      {/* Laci daftar look */}
      <div className="drawer" id="hero-laci" data-el="drawer" aria-hidden="true">
        <div className="drawer__top">
          <span className="cap">Semua look · Vol. 01</span>
          <button className="pill" data-el="drawerClose" type="button">Tutup</button>
        </div>
        <ol className="drawer__list" data-el="drawerList"></ol>
        <nav className="drawer__nav" aria-label="Menu laci">
          <a className="pill" href="#">Vol. 01</a>
          <a className="pill" href="#">Lookbook</a>
          <a className="pill" href="#">Jurnal</a>
          <a className="pill" href="#">Kontak</a>
        </nav>
      </div>

      {/* Tampilan fokus */}
      <div className="focus" data-el="focus" aria-hidden="true">
        <div className="focus__stage" data-el="focusStage"></div>
        <div className="focus__top">
          <p className="focus__cap"><span data-el="focusNum">01.</span><i data-el="focusName"></i></p>
          <button className="focus__close" data-el="focusClose" type="button" aria-label="Tutup look">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <p className="focus__hint cap">Ketuk titik untuk lihat itemnya</p>
      </div>

      {/* Struk */}
      <aside className="slip" data-el="slip" aria-label="Isi look ini" aria-hidden="true">
        <header className="slip__head">
          <span className="slip__logo">{NAMA_TOKO}<i>®</i></span>
          <span className="cap">Vol. 01 · Nota 0004 · Surabaya</span>
          <span className="cap" data-el="slipLook"></span>
        </header>
        <ul className="slip__lines" data-el="lines" role="list"></ul>
        <div className="slip__bundle">
          <p className="slip__msg" data-el="msg" role="status" aria-live="polite"></p>
          <dl className="sum">
            <div><dt className="cap">Subtotal</dt><dd data-el="sumSub"></dd></div>
            <div><dt className="cap">Ambil semua −10%</dt><dd data-el="sumOff"></dd></div>
            <div className="sum__total"><dt>Total</dt><dd data-el="sumTotal"></dd></div>
          </dl>
          <button className="slip__cta" data-el="cta" type="button">
            <span className="t-add">Ambil semua, hemat 10%</span>
            <span className="t-done">Semua sudah di keranjang</span>
            <svg viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6" /></svg>
          </button>
        </div>
        <footer className="slip__foot" aria-hidden="true">
          <span className="slip__code"></span>
          <span className="cap">Terima kasih sudah mampir.</span>
        </footer>
      </aside>

      <div className="toast" data-el="toast" role="status" aria-live="polite"></div>
    </section>
  );
}
