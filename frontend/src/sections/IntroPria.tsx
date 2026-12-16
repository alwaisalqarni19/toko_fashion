import { useEffect, useMemo, useRef } from "react";
import { lookPriaTerapan } from "../data/look";
import { formatRupiah } from "../data/format";
import { useKeranjang } from "../context/KeranjangContext";
import { pasangIntroPria } from "./pria/interaksiPria";
import "./IntroPria.css";

/*
  Section 3 — Intro Pria. Port dari referensi/3 ("Try the Look — Runway").
  Markup statis (judul, kontrol, panel per look, pemilih ukuran) dibuat React dari data.
  Model di panggung dan semua perilaku dipasang oleh pasangIntroPria() (pria/interaksiPria.ts).
*/

const nomor = (n: number) => String(n).padStart(2, "0");
const DISKON = 0.1; // "ambil satu look, hemat 10%"

export default function IntroPria() {
  // Isi produk tiap look (bisa diatur admin); data yang sama dipakai interaksiPria saat dipasang
  const { looks: LOOK_PRIA, produk: PRODUK_PRIA } = useMemo(() => lookPriaTerapan(), []);
  const sectionRef = useRef<HTMLElement>(null);
  const keranjang = useKeranjang();
  const kRef = useRef(keranjang);
  kRef.current = keranjang;

  useEffect(() => {
    return pasangIntroPria(sectionRef.current!, {
      tambah: (item) => kRef.current.tambah(item),
    });
  }, []);

  return (
    <section ref={sectionRef} id="intro-pria" className="pria" aria-labelledby="pria-judul">
      <div className="rw__sticky">
        <div className="rw__grid">
          {/* ---------- Kiri: judul, panggung, kontrol ---------- */}
          <div className="rw__left">
            <div className="rw__head">
              <div className="rw__intro">
                <h2 className="rw__title" id="pria-judul">
                  KOLEKSI PRIA<span className="rw__title-script">coba look-nya</span>
                </h2>
                <p className="rw__sub">Enam look dari kepala sampai kaki. Klik modelnya, lalu ketuk titik untuk lihat itemnya.</p>
              </div>
              <span className="rw__sr" aria-live="polite" aria-atomic="true" data-el="live"></span>
            </div>

            <div className="rw__stage" data-el="stage" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Koleksi pria — geser atau pakai panah untuk ganti look">
              <div className="rw__actors" data-el="actors"></div>
              <span className="rw__sweep" aria-hidden="true"></span>
              <span className="rw__cursor" data-el="cursor" aria-hidden="true">
                <span className="rw__cursor-in">
                  <span className="rw__cursor-label rw__cursor-drag">Geser</span>
                  <span className="rw__cursor-label rw__cursor-view">Lihat</span>
                </span>
              </span>
              <span className="rw__walk" aria-hidden="true"><span className="rw__walk-line"></span></span>
            </div>

            <div className="rw__controls">
              <button type="button" className="rw__icon" data-rw-prev aria-label="Look sebelumnya">
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M25 7H1M7 1L1 7l6 6" /></svg>
              </button>
              <div className="rw__ticks">
                {LOOK_PRIA.map((l, i) => (
                  <button key={i} type="button" className="rw__tick" data-rw-tick={i} aria-current={i === 0 ? "true" : "false"} aria-label={`Look ${i + 1}: ${l.nama}`}>
                    <span className="rw__tick-bar"></span>
                    <span className="rw__tick-label">{nomor(i + 1)}<span className="rw__tick-name">{"  " + l.nama}</span></span>
                  </button>
                ))}
              </div>
              <button type="button" className="rw__icon rw__auto" data-rw-auto aria-pressed="false" aria-label="Putar otomatis">
                <svg className="i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
                <svg className="i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" /></svg>
              </button>
              <button type="button" className="rw__icon" data-rw-next aria-label="Look berikutnya">
                <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6" /></svg>
              </button>
            </div>

            {/* Popup "lihat look" */}
            <div className="rw__lb" data-el="lb" role="region" aria-label="Lihat look" aria-hidden="true">
              <div className="rw__lb-stage" data-el="lbStage"></div>
              <div className="rw__lb-top">
                <p className="rw__lb-cap"><span className="rw__lb-kicker" data-el="lbKicker"></span><span className="rw__lb-name" data-el="lbName"></span></p>
                <button type="button" className="rw__lb-close" data-rw-zoom-close aria-label="Tutup">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
                </button>
              </div>
              <p className="rw__lb-hint">Ketuk titik untuk lihat itemnya</p>
            </div>
          </div>

          {/* ---------- Kanan: panel "Isi look ini" ---------- */}
          <aside className="rw__panel" aria-label="Isi look ini">
            <div className="rw__panel-inner">
              <div className="rw__panel-head">
                <h3 className="rw__panel-title">Isi look ini</h3>
                <span className="rw__label" data-el="pieces">3 item</span>
              </div>

              {LOOK_PRIA.map((look, li) => {
                const produk = look.item.map((k) => PRODUK_PRIA[k]);
                const total = produk.reduce((s, p) => s + p.harga, 0);
                return (
                  <div key={li} className={"rw__look-panel" + (li === 0 ? " is-in" : "")} data-rw-panel={li} hidden={li !== 0}>
                    <div className="rw__mhead">
                      <span className="rw__mhead-title">{look.nama}</span>
                      <span className="rw__label">{produk.length} item</span>
                    </div>
                    <ul className="rw__items" role="list">
                      {produk.map((p, pi) => {
                        const n = pi + 1;
                        const idPicker = `pria-pilih-${li}-${n}`;
                        return (
                          <li key={p.id} className="rw__item" data-rw-card={n} data-id={p.id} data-title={p.nama} style={{ ["--i" as string]: n }}>
                            {look.baru?.includes(n) && <span className="rw__tag"><span className="rw__tag-text">Baru</span></span>}
                            <span className="rw__media" aria-hidden="true">
                              <img src={p.gambar} alt="" loading="lazy" decoding="async" width={400} height={500} />
                              <span className="rw__num">{n}</span>
                            </span>
                            <div className="rw__info">
                              <span className="rw__type">{p.jenis}</span>
                              <span className="rw__name">{p.nama}</span>
                              <span className="rw__price"><span>{formatRupiah(p.harga)}</span></span>
                            </div>
                            <button type="button" className="rw__add" data-rw-add aria-expanded="false" aria-controls={idPicker} aria-label={`Pilih ukuran: ${p.nama}`} data-added-label={`Sudah di keranjang: ${p.nama}`}>
                              <svg className="i-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
                              <svg className="i-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7" /></svg>
                              <svg className="i-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
                            </button>
                            {/* Pemilih ukuran: di desktop muncul di dalam baris, di HP pindah ke lembar bawah */}
                            <div className="rw__picker" id={idPicker} data-rw-picker hidden>
                              <div className="rw__picker-head">
                                <img src={p.gambar} alt="" width={160} height={200} />
                                <div>
                                  <div className="rw__picker-title">{p.nama}</div>
                                  <div className="rw__picker-price">{formatRupiah(p.harga)}</div>
                                </div>
                                <button type="button" className="rw__pick-close" data-rw-pick-close aria-label="Tutup">
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
                                </button>
                              </div>
                              <fieldset className="rw__opt">
                                <legend className="rw__opt-name">{p.jenis === "Sepatu" ? "Ukuran sepatu" : "Ukuran"}</legend>
                                <div className="rw__opt-values">
                                  {p.ukuran.map((u, ui) => (
                                    <label key={u} className="rw__pill">
                                      <input type="radio" name={`pria-ukuran-${li}-${n}`} value={u} defaultChecked={ui === 0} data-rw-option />
                                      <span className="rw__pill-label">{u}</span>
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                              <button type="button" className="rw__confirm" data-rw-confirm>
                                <span>Masuk keranjang</span><span className="rw__sr"> — {p.nama}</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="rw__bundle">
                      <p className="rw__msg" data-rw-msg role="status" aria-live="polite" hidden></p>
                      <div className="rw__bundle-row">
                        <div className="rw__bundle-copy">
                          <span className="rw__bundle-title">Ambil satu look</span>
                          <span className="rw__bundle-note">Ambil ketiganya, hemat 10%</span>
                        </div>
                        <div className="rw__bundle-price">
                          <s>{formatRupiah(total)}</s>
                          <strong>{formatRupiah(Math.round(total * (1 - DISKON)))}</strong>
                        </div>
                      </div>
                      <button type="button" className="rw__cta" data-rw-all>
                        <span className="rw__cta-add">Ambil satu look</span>
                        <span className="rw__cta-m">Ambil satu look — {formatRupiah(Math.round(total * (1 - DISKON)))}</span>
                        <span className="rw__cta-done">Satu look sudah di keranjang</span>
                        <svg className="i-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 7h24M19 1l6 6-6 6" /></svg>
                        <svg className="i-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9" /></svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
