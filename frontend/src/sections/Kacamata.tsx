import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useKeranjang } from "../context/KeranjangContext";
import { cariKatalog, stokUkuran } from "../data/katalog";
import { formatRupiah } from "../data/format";
import { LOOK_KACAMATA, POSISI_PIN } from "./kacamata/data";
import { pasangRunway } from "./kacamata/runway";
import "./Kacamata.css";

/*
  Section Kacamata (kelompok 7 dari 8 di Beranda, setelah Tas). Port komponen "runway" dari referensi/7-kacamata.
  Markup di bawah mengikuti HTML aslinya (teks sudah bahasa Indonesia, gambar lokal).
  Semua gerak & perilaku (cincin berpegas, seret, putar otomatis, popup + pin,
  panel daftar, pemilih ukuran) dipasang oleh pasangRunway() di kacamata/runway.ts.
  Elemen yang dipakai JavaScript ditandai atribut data-rw-*.
*/

const JUMLAH_MODEL = 12; // 6 look tampil dua kali di cincin

// Harga & stok terkini dari katalog (admin bisa mengubahnya)
const hargaDari = (id: string, cadangan: number) => cariKatalog(id)?.harga ?? cadangan;
const ukuranAwal = (id: string, daftar: string[]) => daftar.find((u) => stokUkuran(id, u) > 0) ?? daftar[0];

// Ikon kecil (sama dengan referensi)
const IkonTambah = () => (
  <>
    <svg className="rw__add-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
    <svg className="rw__add-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" /></svg>
  </>
);
const IkonTutup = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
);

export default function Kacamata() {
  const rootRef = useRef<HTMLElement>(null);
  const { tambah } = useKeranjang();
  // Simpan fungsi terbaru di ref, supaya efek cukup dipasang sekali
  const tambahRef = useRef(tambah);
  tambahRef.current = tambah;

  useEffect(() => {
    return pasangRunway(rootRef.current!, {
      tambah: (b) => tambahRef.current({ id: b.id, nama: b.nama, harga: b.harga, gambar: b.gambar, ukuran: b.ukuran }),
      stok: stokUkuran,
    });
  }, []);

  // Foto model (dipakai di antrean, hero, dan popup)
  const fotoModel = (i: number, malas: boolean) => {
    const l = LOOK_KACAMATA[i];
    return (
      <img
        src={l.foto640}
        srcSet={`${l.foto640} 640w, ${l.foto1080} 1080w`}
        sizes="(min-width: 1800px) 540px, (min-width: 750px) 420px, 320px"
        loading={malas ? "lazy" : "eager"}
        decoding="async"
        width="1080"
        height="1910"
        draggable="false"
        data-model-image
        alt={l.nama}
      />
    );
  };

  return (
    <section
      ref={rootRef}
      id="kacamata"
      className="rw rw--popup rw--list has-dividers"
      data-autoplay="true"
      data-speed="5000"
      data-mheight-vh="109"
      aria-labelledby="kacamata-judul"
    >
      <div className="rw__sticky">
        <div className="rw__grid">
          <div className="rw__left">
            <div className="rw__head">
              <div className="rw__intro">
                <h2 id="kacamata-judul" className="rw__title">Cobain bingkainya.</h2>
                <p className="rw__sub">Enam bingkai, enam gaya. Ketuk pin untuk lihat produknya.</p>
              </div>
              <span className="rw__sr" aria-live="polite" aria-atomic="true" data-rw-live></span>
            </div>

            <div
              className="rw__stage"
              data-rw-stage
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label="Cobain bingkainya — pakai panah kiri/kanan atau geser untuk ganti look"
            >
              {/* 12 model di cincin (6 look x 2). Model depan diganti "hero" yang bisa diklik. */}
              <div className="rw__actors" data-rw-actors>
                {Array.from({ length: JUMLAH_MODEL }, (_, a) => {
                  const i = a % LOOK_KACAMATA.length;
                  return (
                    <div key={a} className="rw__model" data-rw-model data-index={a} aria-hidden="true">
                      <span className="rw__shadow"></span>
                      <div className="rw__figure" style={{ "--rw-ar": 0.5625 } as React.CSSProperties}>
                        <div className="rw__art">
                          {fotoModel(i, true)}
                          <button className="rw__hit" type="button" data-rw-go={i} aria-label={`Look ${i + 1}: ${LOOK_KACAMATA[i].nama}`} tabIndex={-1}></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hero: model depan yang tajam, klik = popup "lihat look" berisi pin produk */}
              <div className="rw__heroes" data-rw-heroes>
                {LOOK_KACAMATA.map((l, i) => (
                  <div
                    key={l.nama}
                    className={"rw__hero" + (i === 0 ? " is-on" : "")}
                    data-rw-hero
                    data-index={i}
                    data-name={l.nama}
                    data-label={`Look ${i + 1}: ${l.nama}`}
                    data-probe={l.foto640}
                    aria-hidden={i === 0 ? "false" : "true"}
                  >
                    <div className="rw__morph">
                      <span className="rw__shadow"></span>
                      <div className="rw__figure" style={{ "--rw-ar": 0.5625 } as React.CSSProperties}>
                        <div className="rw__art">
                          {fotoModel(i, i !== 0)}
                          <button className="rw__zoom" type="button" data-rw-zoom aria-label={`Lihat look: ${l.nama}`} tabIndex={i === 0 ? 0 : -1}></button>
                          <div className="rw__pins">
                            {l.produk.map((p, n) => (
                              <button
                                key={p.id}
                                className="rw__pin"
                                type="button"
                                data-rw-pin={n + 1}
                                data-tip={p.nama}
                                style={{ left: `${POSISI_PIN[n][0]}%`, top: `${POSISI_PIN[n][1]}%`, "--pi": n + 1 } as React.CSSProperties}
                                aria-label={`${n + 1}: ${p.nama}`}
                                tabIndex={-1}
                              >
                                <span className="rw__pin-dot">{n + 1}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <span className="rw__sweep" aria-hidden="true"></span>
              <span className="rw__cursor" data-rw-cursor aria-hidden="true">
                <span className="rw__cursor-in">
                  <span className="rw__cursor-label rw__cursor-drag">Geser</span>
                  <span className="rw__cursor-label rw__cursor-view">Lihat</span>
                </span>
              </span>
              <span className="rw__walk" aria-hidden="true"><span className="rw__walk-line"></span></span>
            </div>

            {/* Kontrol: sebelumnya, garis look (dengan bilah putar otomatis), putar/jeda, berikutnya */}
            <div className="rw__controls">
              <button className="rw__icon" type="button" data-rw-prev aria-label="Look sebelumnya">
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M25 7H1M7 1L1 7l6 6" /></svg>
              </button>
              <div className="rw__ticks">
                {LOOK_KACAMATA.map((l, i) => (
                  <button key={l.nama} className="rw__tick" type="button" data-rw-tick={i} aria-current={i === 0 ? "true" : "false"} aria-label={`Look ${i + 1}: ${l.nama}`}>
                    <span className="rw__tick-bar"></span>
                    <span className="rw__tick-label">
                      {String(i + 1).padStart(2, "0")}
                      <span className="rw__tick-name">&nbsp;&nbsp;{l.nama}</span>
                    </span>
                  </button>
                ))}
              </div>
              <button className="rw__icon rw__auto" type="button" data-rw-auto aria-pressed="false" aria-label="Putar otomatis">
                <svg className="rw__auto-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
                <svg className="rw__auto-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" /></svg>
              </button>
              <button className="rw__icon" type="button" data-rw-next aria-label="Look berikutnya">
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6" /></svg>
              </button>
            </div>

            {/* Popup "lihat look": model membesar, pin produk muncul */}
            <div className="rw__lb" data-rw-lb role="region" aria-label="Lihat look" aria-hidden="true" inert>
              <div className="rw__lb-stage" data-rw-lb-stage></div>
              <div className="rw__lb-top">
                <p className="rw__lb-cap">
                  <span className="rw__lb-kicker" data-rw-lb-kicker></span>
                  <span className="rw__lb-name" data-rw-lb-name></span>
                </p>
                <button className="rw__lb-close" type="button" data-rw-zoom-close aria-label="Tutup">
                  <IkonTutup />
                </button>
              </div>
              <p className="rw__lb-hint">Ketuk titik untuk lihat produknya</p>
            </div>
          </div>

          {/* Panel daftar: produk di look yang sedang aktif */}
          <aside className="rw__panel has-rule" aria-label="Produk di look ini">
            <div className="rw__panel-inner">
              <div className="rw__panel-head">
                <h3 className="rw__panel-title">Di look ini</h3>
                <span className="rw__label" data-rw-pieces>3 barang</span>
              </div>

              {LOOK_KACAMATA.map((l, li) => {
                const total = l.produk.reduce((n, p) => n + hargaDari(p.id, p.harga), 0);
                return (
                  <div
                    key={l.nama}
                    className={"rw__look-panel" + (li === 0 ? " is-in" : "")}
                    data-rw-panel={li}
                    data-pieces={`${l.produk.length} barang`}
                    hidden={li !== 0}
                  >
                    <div className="rw__mhead">
                      <span className="rw__mhead-title">{l.nama}</span>
                      <span className="rw__label">{l.produk.length} barang</span>
                    </div>
                    <ul className="rw__items" role="list">
                      {l.produk.map((p, n) => {
                        const harga = hargaDari(p.id, p.harga);
                        const idPemilih = `pemilih-${p.id}`;
                        const awal = ukuranAwal(p.id, p.ukuran);
                        return (
                          <li
                            key={p.id}
                            className="rw__item"
                            data-rw-card={n + 1}
                            style={{ "--i": n + 1 } as React.CSSProperties}
                            data-title={p.nama}
                            data-id={p.id}
                            data-price={harga}
                            data-image={p.gambar}
                          >
                            <Link className="rw__media" to={`/produk/${p.id}`} tabIndex={-1} aria-hidden="true">
                              <img className="rw__cell" src={p.gambar} alt="" loading="lazy" decoding="async" width="600" height="600" draggable="false" />
                              <span className="rw__num">{n + 1}</span>
                            </Link>
                            <div className="rw__info">
                              <span className="rw__type">Kacamata</span>
                              <Link className="rw__name" to={`/produk/${p.id}`}>{p.nama}</Link>
                              <span className="rw__price"><span>{formatRupiah(harga)}</span></span>
                            </div>
                            <button
                              className="rw__add"
                              type="button"
                              data-rw-add
                              aria-expanded="false"
                              aria-controls={idPemilih}
                              aria-label={`Masukkan ke keranjang: ${p.nama}`}
                              data-added-label={`Sudah di keranjang: ${p.nama}`}
                            >
                              <IkonTambah />
                            </button>

                            {/* Pemilih ukuran (di HP tampil sebagai lembar dari bawah) */}
                            <div className="rw__picker" id={idPemilih} data-rw-picker hidden>
                              <div className="rw__picker-head">
                                <div className="rw__picker-thumb"><img className="rw__cell" src={p.gambar} alt="" loading="lazy" decoding="async" /></div>
                                <div className="rw__picker-meta">
                                  <span className="rw__picker-title">{p.nama}</span>
                                  <span className="rw__picker-price">{formatRupiah(harga)}</span>
                                </div>
                                <button className="rw__picker-close" type="button" data-rw-pick-close aria-label="Tutup">
                                  <IkonTutup />
                                </button>
                              </div>
                              <fieldset className="rw__opt">
                                <legend className="rw__opt-name">Ukuran bingkai</legend>
                                <div className="rw__opt-values">
                                  {p.ukuran.map((u) => (
                                    <label key={u} className="rw__pill">
                                      <input type="radio" name={`ukuran-${p.id}`} value={u} data-rw-option="0" defaultChecked={u === awal} />
                                      <span className="rw__pill-label">{u}</span>
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                              <button className="rw__confirm" type="button" data-rw-confirm>
                                <span data-rw-confirm-label>Masuk keranjang</span>
                                <span className="rw__sr"> — {p.nama}</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="rw__bundle has-rule">
                      <p className="rw__msg" data-rw-msg role="status" aria-live="polite"></p>
                      <div className="rw__bundle-row">
                        <div className="rw__bundle-copy">
                          <span className="rw__bundle-title">Lengkapi look-nya</span>
                          <span className="rw__bundle-note">Ketiga barang sekaligus</span>
                        </div>
                        <div className="rw__bundle-price"><strong>{formatRupiah(total)}</strong></div>
                      </div>
                      <button className="rw__cta" type="button" data-rw-all>
                        <span className="rw__cta-add">Masukkan semua ke keranjang</span>
                        <span className="rw__cta-m">Masukkan semua — {formatRupiah(total)}</span>
                        <span className="rw__cta-done">Satu look sudah di keranjang</span>
                        <svg className="rw__cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6" /></svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </div>

      {/* Latar gelap di belakang lembar ukuran HP */}
      <button className="rw__pick-scrim" type="button" data-rw-pick-close tabIndex={-1} aria-hidden="true"></button>
    </section>
  );
}
