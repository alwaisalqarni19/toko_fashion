import { useCallback, useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { NAMA_TOKO } from "../../data/toko";
import type { Cerita } from "../../data/cerita";
import { kurangiGerak } from "../../animations/scroll";

/*
  PenampilCerita — dialog layar penuh ala story Instagram.
  - Video baru dimuat & diputar di sini (setelah lingkaran ditekan), dengan suara; ada tombol bisu.
  - Bilah kemajuan per cerita mengikuti currentTime / duration.
  - Ketuk kanan = berikutnya, kiri = sebelumnya, tahan = jeda, geser ke bawah = tutup.
  - Keyboard: ← → pindah, Spasi jeda, Esc tutup. Fokus dikunci di dalam dialog.
  - Cerita terakhir selesai -> tutup otomatis.
*/

type Props = {
  daftar: Cerita[];
  mulai: number;
  tutup: () => void;
  saatDilihat: (id: string) => void;
};

const JEDA_TAHAN = 220; // ms ditahan sebelum dianggap "tahan untuk jeda"

export default function PenampilCerita({ daftar, mulai, tutup, saatDilihat }: Props) {
  const navigasi = useNavigate();
  const [idx, setIdx] = useState(mulai);
  const [jeda, setJeda] = useState(false);
  const [bisu, setBisu] = useState(false);
  const [galat, setGalat] = useState(false);
  const [kemajuan, setKemajuan] = useState(0);
  const [menutup, setMenutup] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tekan = useRef<{ x: number; y: number; timer: number; ditahan: boolean } | null>(null);
  const cerita = daftar[idx];
  const terakhir = idx === daftar.length - 1;

  // Tutup dengan memudar (tanpa animasi bila pengguna meminta gerak dikurangi)
  const tutupHalus = useCallback(() => {
    if (kurangiGerak()) return tutup();
    setMenutup(true);
    window.setTimeout(tutup, 180);
  }, [tutup]);

  const berikut = useCallback(() => {
    if (terakhir) tutupHalus();
    else setIdx((i) => i + 1);
  }, [terakhir, tutupHalus]);

  const sebelum = useCallback(() => {
    if (idx > 0) setIdx((i) => i - 1);
    else if (videoRef.current) videoRef.current.currentTime = 0; // cerita pertama: ulang dari awal
  }, [idx]);

  // Buka: kunci gulir halaman, fokus ke dialog
  useEffect(() => {
    const lama = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.documentElement.style.overflow = lama;
    };
  }, []);

  // Ganti cerita: tandai dilihat, mulai dari awal, putar
  useEffect(() => {
    saatDilihat(cerita.id);
    setGalat(false);
    setJeda(false);
    setKemajuan(0);
    const v = videoRef.current;
    if (!v) return;
    v.muted = bisu;
    v.play().catch((e: DOMException) => {
      // Browser menolak memutar dengan suara -> putar tanpa suara, tombol bisu menunjukkan statusnya
      if (e.name === "NotAllowedError") {
        v.muted = true;
        setBisu(true);
        v.play().catch(() => setJeda(true));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  // Jeda / lanjut
  useEffect(() => {
    const v = videoRef.current;
    if (!v || galat) return;
    if (jeda) v.pause();
    else v.play().catch(() => {});
  }, [jeda, galat]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = bisu;
  }, [bisu]);

  // Bilah kemajuan: baca waktu video tiap bingkai (lebih halus daripada event timeupdate)
  useEffect(() => {
    let id = 0;
    const jalan = () => {
      const v = videoRef.current;
      if (v && v.duration) setKemajuan(Math.min(1, v.currentTime / v.duration));
      id = requestAnimationFrame(jalan);
    };
    id = requestAnimationFrame(jalan);
    return () => cancelAnimationFrame(id);
  }, []);

  // Keyboard: Esc, panah, spasi, dan Tab dikunci di dalam dialog
  useEffect(() => {
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        tutupHalus();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        berikut();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        sebelum();
      } else if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); // spasi selalu jeda, tidak menekan tombol yang sedang fokus
        setJeda((j) => !j);
      } else if (e.key === "Tab" && dialogRef.current) {
        const bisa = [...dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        if (!bisa.length) return;
        const awal = bisa[0], akhir = bisa[bisa.length - 1];
        const aktif = document.activeElement;
        if (e.shiftKey && (aktif === awal || aktif === dialogRef.current)) {
          e.preventDefault();
          akhir.focus();
        } else if (!e.shiftKey && aktif === akhir) {
          e.preventDefault();
          awal.focus();
        }
      }
    };
    window.addEventListener("keydown", tombol);
    return () => window.removeEventListener("keydown", tombol);
  }, [berikut, sebelum, tutupHalus]);

  // ---------- Sentuh / klik di area video ----------
  function turun(e: PE<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const timer = window.setTimeout(() => {
      if (tekan.current) {
        tekan.current.ditahan = true;
        setJeda(true);
      }
    }, JEDA_TAHAN);
    tekan.current = { x: e.clientX, y: e.clientY, timer, ditahan: false };
  }
  function naik(e: PE<HTMLDivElement>) {
    const t = tekan.current;
    tekan.current = null;
    if (!t) return;
    clearTimeout(t.timer);
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (dy > 90 && Math.abs(dx) < 80) return tutupHalus(); // geser ke bawah
    if (t.ditahan) return setJeda(false); // lepas setelah ditahan = lanjut
    if (Math.abs(dx) > 30 || Math.abs(dy) > 30) return; // geser kecil: abaikan
    const kotak = e.currentTarget.getBoundingClientRect();
    if (e.clientX - kotak.left < kotak.width / 2) sebelum();
    else berikut();
  }
  function batalTekan() {
    const t = tekan.current;
    tekan.current = null;
    if (!t) return;
    clearTimeout(t.timer);
    if (t.ditahan) setJeda(false);
  }

  function pergi(ke: string) {
    tutup();
    navigasi(ke);
  }

  return createPortal(
    <div
      ref={dialogRef}
      className={"penampil" + (menutup ? " is-menutup" : "")}
      role="dialog"
      aria-modal="true"
      aria-label={`Cerita ${NAMA_TOKO}`}
      tabIndex={-1}
    >
      {/* Latar: klik di luar video = tutup */}
      <div className="penampil__latar" onClick={tutupHalus} aria-hidden="true" />

      <button type="button" className="penampil__panah penampil__panah--kiri" onClick={sebelum} aria-label="Cerita sebelumnya" disabled={idx === 0}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6" /></svg>
      </button>

      <div className="penampil__bingkai" style={{ aspectRatio: cerita.rasio.replace("/", " / "), ["--rasio" as string]: cerita.rasio === "4/5" ? 0.8 : 0.5625 }}>
        <video
          key={cerita.id}
          ref={videoRef}
          className="penampil__video"
          src={cerita.video}
          poster={cerita.poster}
          playsInline
          preload="none" // baru diunduh saat play() dipanggil (setelah lingkaran ditekan)
          onEnded={berikut}
          onError={() => setGalat(true)}
        />

        {/* Area ketuk: kiri = sebelumnya, kanan = berikutnya, tahan = jeda */}
        <div
          className="penampil__ketuk"
          onPointerDown={turun}
          onPointerUp={naik}
          onPointerCancel={batalTekan}
          onContextMenu={(e) => e.preventDefault()}
          aria-hidden="true"
        />

        <div className="penampil__atas">
          <div className="penampil__kemajuan" aria-hidden="true">
            {daftar.map((c, i) => (
              <span key={c.id}>
                <i style={{ transform: `scaleX(${i < idx ? 1 : i === idx ? kemajuan : 0})` }} />
              </span>
            ))}
          </div>
          <div className="penampil__kepala">
            <img src={cerita.poster} alt="" className="penampil__sampul" />
            <p className="penampil__nama">
              <strong>{NAMA_TOKO}</strong>
              <span>Baru saja · {cerita.judul}</span>
            </p>
            <button type="button" className="penampil__ikon" onClick={() => setJeda((j) => !j)} aria-label={jeda ? "Lanjutkan cerita" : "Jeda cerita"} aria-pressed={jeda}>
              {jeda ? (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>
              )}
            </button>
            <button type="button" className="penampil__ikon" onClick={() => setBisu((b) => !b)} aria-label={bisu ? "Nyalakan suara" : "Bisukan suara"} aria-pressed={bisu}>
              {bisu ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>
              )}
            </button>
            <button type="button" className="penampil__ikon" onClick={tutupHalus} aria-label="Tutup cerita">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </div>

        <div className="penampil__bawah">
          <button type="button" className="penampil__ajak" onClick={() => pergi(cerita.tautan.ke)}>{cerita.tautan.teks}</button>
          <button type="button" className="penampil__tautan" onClick={() => pergi(cerita.tautan.ke)}>Lihat koleksinya</button>
        </div>

        {galat && (
          <div className="penampil__galat" role="alert">
            <p>Videonya belum bisa diputar. Coba lagi nanti.</p>
            <button type="button" className="penampil__ajak" onClick={tutupHalus}>Tutup</button>
          </div>
        )}

        {/* Untuk pembaca layar */}
        <p className="penampil__sr" aria-live="polite">
          {`Cerita ${idx + 1} dari ${daftar.length}: ${cerita.judul}${jeda ? ", dijeda" : ""}`}
        </p>
      </div>

      <button type="button" className="penampil__panah penampil__panah--kanan" onClick={berikut} aria-label={terakhir ? "Tutup cerita" : "Cerita berikutnya"}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
      </button>
    </div>,
    document.body
  );
}
