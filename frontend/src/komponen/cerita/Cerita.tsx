import { useEffect, useRef, useState } from "react";
import { DAFTAR_CERITA, bacaDilihat, tandaiDilihat } from "../../data/cerita";
import PenampilCerita from "./PenampilCerita";
import "./cerita.css";

/*
  Section "Cerita" — paling akhir di Beranda (setelah Tas, sebelum Footer)
  Deretan lingkaran sampul (cincin gradasi Pink -> Mocha = belum dilihat, abu hangat = sudah dilihat).
  Di sini TIDAK ada <video>: video baru dimuat setelah lingkaran ditekan (lihat PenampilCerita).
*/
export default function Cerita() {
  const [dilihat, setDilihat] = useState<string[]>(bacaDilihat);
  const [buka, setBuka] = useState<number | null>(null);
  const tombolRef = useRef<(HTMLButtonElement | null)[]>([]);
  const dibukaDari = useRef(0);

  function bukaCerita(i: number) {
    dibukaDari.current = i;
    setBuka(i);
  }

  const pernahBuka = useRef(false);
  function tutup() {
    setBuka(null);
  }

  // Setelah penampil ditutup, fokus kembali ke lingkaran yang tadi ditekan
  // (kecuali penutupan karena pindah halaman: lingkarannya sudah tidak ada)
  useEffect(() => {
    if (buka !== null) {
      pernahBuka.current = true;
      return;
    }
    if (pernahBuka.current) tombolRef.current[dibukaDari.current]?.focus({ preventScroll: true });
  }, [buka]);

  return (
    <section id="cerita" className="cerita" aria-labelledby="cerita-judul">
      <div className="cerita__isi">
        <div className="cerita__kepala">
          <p className="cerita__script">Cerita Kami</p>
          <h2 id="cerita-judul" className="cerita__judul">Cerita</h2>
          <p className="cerita__ket">Intip koleksi terbaru lewat video singkat. Ketuk lingkarannya untuk menonton.</p>
        </div>

        <ul className="cerita__baris" role="list">
          {DAFTAR_CERITA.map((c, i) => {
            const sudah = dilihat.includes(c.id);
            return (
              <li key={c.id}>
                <button
                  ref={(el) => {
                    tombolRef.current[i] = el;
                  }}
                  type="button"
                  className={"cerita__lingkaran" + (sudah ? " is-dilihat" : "")}
                  onClick={() => bukaCerita(i)}
                  aria-label={`Putar cerita ${c.judul}${sudah ? " (sudah dilihat)" : ""}`}
                >
                  <span className="cerita__cincin">
                    <img src={c.poster} alt="" width={104} height={104} loading="lazy" decoding="async" />
                  </span>
                  <span className="cerita__label">{c.judul}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {buka !== null && (
        <PenampilCerita daftar={DAFTAR_CERITA} mulai={buka} tutup={tutup} saatDilihat={(id) => setDilihat(tandaiDilihat(id))} />
      )}
    </section>
  );
}
