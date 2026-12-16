/*
  Pelacak Pesanan: paket di atas konveyor isometrik berpindah ke stasiun sesuai status pesanan.
  Gambar statis dibuat sekali (string SVG dari pelacak/gambar.ts); yang bergerak hanya paket dan tekstur sabuk.
*/
import { useEffect, useMemo, useRef, useState } from "react";
import { kurangiGerak } from "../animations/scroll";
import type { StatusPesanan } from "../data/pesanan";
import { lineSvg, translateAlong } from "./pelacak/iso-kit";
import { matriksPutar } from "./pelacak/prisma";
import {
  BELAKANG,
  DEPAN,
  HALO,
  LASER_PAKET,
  LASER_SABUK,
  LEBAR,
  P,
  POROS_MIRING,
  POSISI,
  TINGGI,
  UJUNG_SABUK,
  gambarPaket,
  garisSabuk,
} from "./pelacak/gambar";
import "./pelacak/iso.css";
import "./PelacakPesanan.css";

export type StatusPelacak = "Diproses" | "Dikirim" | "Selesai" | "Dibatalkan";

type Props = {
  status: StatusPelacak;
  nomor?: string;
  ringkas?: boolean;
  // Saat dibatalkan, paket berhenti di stasiun ini (default: Diproses)
  berhentiDi?: "Diproses" | "Dikirim";
};

// Status data pesanan ("Batal") → status pelacak ("Dibatalkan")
export const keStatusPelacak = (s: StatusPesanan): StatusPelacak => (s === "Batal" ? "Dibatalkan" : s);

const TAHAP = ["Diproses", "Dikirim", "Selesai"] as const;
const BACAAN: Record<StatusPelacak, string> = {
  Diproses: "Sedang diproses",
  Dikirim: "Dalam perjalanan",
  Selesai: "Sudah sampai",
  Dibatalkan: "Pesanan dibatalkan",
};

const DURASI = 1200; // ms perjalanan paket
const MIRING = -5; // derajat miring saat batal (lebih dari ini sudut paket menyentuh kepala pemindai)
const RAYAP = 9; // satuan/detik, sabuk merayap pelan saat diam
const halus = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function PelacakPesanan({ status, nomor = "", ringkas = false, berhentiDi = "Diproses" }: Props) {
  const akar = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const posisi = useRef<number>(POSISI.awal);
  const geserSabuk = useRef(0);
  const sudut = useRef(0);
  const animasi = useRef(0);
  const terlihat = useRef(true);
  const [tiba, setTiba] = useState(false);

  const stasiun = status === "Dibatalkan" ? berhentiDi : status;
  const tujuan = POSISI[stasiun];
  const batal = status === "Dibatalkan";
  const aktif = batal || !tiba ? undefined : TAHAP.indexOf(stasiun);

  const isi = useMemo(
    () =>
      BELAKANG +
      lineSvg(garisSabuk(0), { tone: "faint" }).replace("<path", "<path data-sabuk") +
      LASER_SABUK +
      `<g data-paket><g data-miring class="pk-paket">${gambarPaket(nomor)}</g></g>` +
      LASER_PAKET +
      DEPAN,
    [nomor],
  );

  // Tulis posisi paket, kemiringan dan tekstur sabuk langsung ke DOM (tanpa render ulang)
  function tulis() {
    const s = svg.current;
    if (!s) return;
    s.querySelector("[data-paket]")?.setAttribute("transform", translateAlong(P, [posisi.current, 0, 0]));
    s.querySelector("[data-miring]")?.setAttribute("transform", sudut.current ? matriksPutar(P, POROS_MIRING, sudut.current) : "");
    s.querySelector("[data-sabuk]")?.setAttribute("d", garisSabuk(geserSabuk.current));
  }

  // Gerak paket ke stasiun tujuan
  useEffect(() => {
    cancelAnimationFrame(animasi.current);
    setTiba(false);
    const sudutAkhir = batal ? MIRING : 0;

    if (kurangiGerak()) {
      posisi.current = tujuan;
      sudut.current = sudutAkhir;
      tulis();
      setTiba(true);
      return;
    }

    tulis();
    const dari = posisi.current;
    const sudutAwal = sudut.current;
    const mulai = performance.now();
    let sebelum = mulai;
    let sudahTiba = false;
    let waktuTiba = 0;

    const langkah = (kini: number) => {
      const dt = Math.min(0.05, (kini - sebelum) / 1000);
      sebelum = kini;
      const t = Math.min(1, (kini - mulai) / DURASI);
      const lama = posisi.current;
      posisi.current = dari + (tujuan - dari) * halus(t);
      // Sabuk ikut maju selama paket masih di atas sabuk
      if (lama < UJUNG_SABUK) geserSabuk.current += posisi.current - lama;

      if (!sudahTiba) {
        sudut.current = sudutAwal * (1 - halus(t));
        if (t >= 1) {
          sudahTiba = true;
          waktuTiba = kini;
          setTiba(true);
        }
      } else {
        const u = Math.min(1, (kini - waktuTiba) / 450);
        sudut.current = sudutAkhir * halus(u);
      }

      const merayap = !batal && status !== "Selesai" && terlihat.current;
      if (sudahTiba && merayap) geserSabuk.current += RAYAP * dt;
      tulis();

      const masihGerak = !sudahTiba || sudut.current !== sudutAkhir;
      if (masihGerak || merayap) animasi.current = requestAnimationFrame(langkah);
    };
    animasi.current = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(animasi.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tujuan, batal, status, isi]);

  // Berhenti merayap saat tidak terlihat, lanjut lagi saat terlihat
  useEffect(() => {
    const el = akar.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      const dulu = terlihat.current;
      terlihat.current = !!e?.isIntersecting;
      if (!dulu && terlihat.current && !batal && status !== "Selesai" && !kurangiGerak() && posisi.current === tujuan) {
        cancelAnimationFrame(animasi.current);
        let sebelum = performance.now();
        const rayap = (kini: number) => {
          const dt = Math.min(0.05, (kini - sebelum) / 1000);
          sebelum = kini;
          geserSabuk.current += RAYAP * dt;
          tulis();
          if (terlihat.current) animasi.current = requestAnimationFrame(rayap);
        };
        animasi.current = requestAnimationFrame(rayap);
      }
    });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batal, status, tujuan]);

  const label = `Pesanan ${nomor || ""}: status ${status}`.replace("  ", " ");

  return (
    <figure
      ref={akar}
      className={`pelacak${ringkas ? " pelacak--ringkas" : ""}`}
      data-status={status}
      data-tiba={tiba ? "1" : "0"}
      data-aktif={aktif ?? ""}
    >
      <div className="iso iso-plate pelacak__plat" data-theme="light">
        {!ringkas && (
          <div className="iso-plate-corners">
            <span className="iso-plate-corner" data-corner="fig">{nomor ? `No. ${nomor}` : "Pesanan"}</span>
            <span className="iso-plate-corner" data-corner="title">Status pesananmu</span>
          </div>
        )}
        <div className="pelacak__kanvas">
          <svg className="iso-svg pelacak__halo" viewBox={`0 0 ${LEBAR} ${TINGGI}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: HALO }} />
          <svg ref={svg} className="iso-svg" viewBox={`0 0 ${LEBAR} ${TINGGI}`} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: isi }} />
        </div>
        {!ringkas && (
          <ol className="pelacak__tahap">
            {TAHAP.map((t, i) => {
              const sekarang = !batal && t === stasiun;
              const lewat = !batal && i < TAHAP.indexOf(stasiun);
              return (
                <li key={t} aria-current={sekarang ? "step" : undefined} data-lewat={lewat ? "1" : undefined}>
                  {t}
                </li>
              );
            })}
          </ol>
        )}
        <p className="pelacak__readout" aria-live="polite">
          {BACAAN[status]}
        </p>
      </div>
    </figure>
  );
}
