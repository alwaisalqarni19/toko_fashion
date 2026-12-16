import { useEffect, useRef } from "react";
import { useKeranjang } from "../context/KeranjangContext";
import { pasangGantunganPria } from "./pria/interaksiRak";
import "./GantunganPria.css";

/*
  Section 4 — Gantungan Pria. Port dari referensi/4 ("Offcut"): rel krom dengan 10 baju
  menyamping dalam CSS 3D, berputar menghadap saat disorot, detail baju besar.
  Markup sama dengan HTML aslinya; perilaku dipasang oleh pasangGantunganPria().
*/
export default function GantunganPria() {
  const sectionRef = useRef<HTMLElement>(null);
  const keranjang = useKeranjang();
  const kRef = useRef(keranjang);
  kRef.current = keranjang;

  useEffect(() => {
    return pasangGantunganPria(sectionRef.current!, {
      tambah: (item) => kRef.current.tambah(item),
    });
  }, []);

  return (
    <section ref={sectionRef} id="pria" className="rak" aria-labelledby="rak-judul">
      <div className="art" data-el="art">
        {/* Ruang: lantai, lampu sorot, vinyet (hiasan), setinggi seluruh artboard */}
        <div className="ruang dim" aria-hidden="true">
          <div className="lantai"></div>
          <div className="garis-lantai"></div>
          <div className="lampu"></div>
          <div className="vinyet"></div>
        </div>
        <div className="isi" data-el="isi">
          <div className="about ui dim">Tentang</div>
          <h2 className="logo dim" id="rak-judul">STREETWEAR<span className="logo-script">edisi terbatas</span></h2>
          <div className="contact ui dim dimmer">Kontak</div>
          {/* Panggung 3D yang dimiringkan mengikuti mouse */}
          <div className="panggung" data-el="panggung">
            <div className="rail-bayang dim" aria-hidden="true"></div>
            <div className="penyangga kiri dim" aria-hidden="true"></div>
            <div className="penyangga kanan dim" aria-hidden="true"></div>
            <div className="rail dim"></div>
            <div className="rack dim" data-el="rack" role="list" aria-label="Baju di rel"></div>
          </div>
          <div className="cap dimmer" data-el="cap" aria-live="polite"><b></b><span></span></div>
          <button type="button" className="avail pill ui dim dimmer" data-el="avail">Lihat ukuran</button>

          {/* Detail baju */}
          <div className="det" role="dialog" aria-modal="true" aria-labelledby="rak-nama" data-el="det">
            <div className="hit" data-el="detHit"></div>
            <div className="big-lantai" aria-hidden="true"></div>
            <div className="big-miring" data-el="bigMiring">
              <div className="big2" data-el="big2"></div>
              <div className="big" data-el="big"></div>
            </div>
            <button type="button" className="arr prev" data-el="prev" aria-label="Baju sebelumnya">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" className="arr next" data-el="next" aria-label="Baju berikutnya">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 5l7 7-7 7" /></svg>
            </button>
            <div className="info" data-el="info">
              <div className="num" data-el="num"></div>
              <div className="name" id="rak-nama" data-el="name"></div>
              <div className="price" data-el="price"></div>
              <div className="ukuran" role="group" aria-label="Ukuran" data-el="ukuran">
                {["S", "M", "L", "XL"].map((u) => (
                  <button key={u} type="button" className="pill ui uk" data-uk={u} aria-pressed="false">{u}</button>
                ))}
              </div>
              <div className="beli">
                <button type="button" className="pill ui" data-el="pilih">Lihat ukuran</button>
                <button type="button" className="pill ui masuk" data-el="masuk">Masuk keranjang</button>
              </div>
            </div>
            <button type="button" className="close ui" data-el="close">Tutup</button>
          </div>
        </div>
        <div className="band dimmer" aria-hidden="true"><div data-el="band"></div></div>
      </div>
    </section>
  );
}
