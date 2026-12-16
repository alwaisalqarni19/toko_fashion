import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { kurangiGerak } from "../animations/scroll";
import "./PemisahSection.css";

gsap.registerPlugin(ScrollTrigger);

/*
  PemisahSection — transisi scroll antar-section di Beranda.
  Pita gelap tipis berisi nama section berikutnya yang bergeser mengikuti scroll (scrub),
  plus satu baris kecil nomor & kalimat pendek.
  Saat masuk layar, pita membesar dari kartu membulat menjadi selebar layar.
  Yang dianimasikan hanya pita ini sendiri, jadi pin GSAP di section lain tidak terganggu.
*/

type Props = {
  nomor: number; // nomor section berikutnya
  total: number;
  nama: string; // nama section berikutnya, mis. "Wanita"
  kalimat: string; // kalimat script pink
};

export default function PemisahSection({ nomor, total, nama, kalimat }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    if (kurangiGerak()) return; // tampil diam tanpa animasi

    // gsap.context: semua tween & ScrollTrigger di dalamnya dibersihkan sekaligus saat unmount
    const ctx = gsap.context(() => {
      const pita = root.querySelector(".pemisah__pita");
      const baris = root.querySelector(".pemisah__baris");
      const isi = root.querySelectorAll(".pemisah__isi > *");

      // 1. Pita membesar: kartu membulat -> selebar layar
      gsap.fromTo(
        pita,
        { scale: 0.94, borderRadius: 32 },
        {
          scale: 1,
          borderRadius: 0,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top bottom", end: "top 55%", scrub: 0.5 },
        }
      );

      // 2. Baris nama bergeser ke kiri selama pita terlihat
      gsap.fromTo(baris, { xPercent: 0 }, {
        xPercent: -30,
        ease: "none",
        scrollTrigger: { trigger: root, start: "top bottom", end: "bottom top", scrub: 0.6 },
      });

      // 3. Nomor & kalimat muncul satu per satu saat pita sampai tengah layar
      gsap.from(isi, {
        y: 28,
        opacity: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: root, start: "top 80%", toggleActions: "play none none reverse" },
      });
    }, root);

    return () => ctx.revert();
  }, []);

  // Nama diulang supaya baris tetap penuh saat digeser
  const ulang = Array.from({ length: 6 }, (_, i) => (
    <span key={i}>
      {nama}
      <i aria-hidden="true">✦</i>
    </span>
  ));
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    // aria-hidden: pita ini hiasan, section sesudahnya sudah punya judul sendiri
    <div ref={rootRef} className="pemisah" aria-hidden="true">
      <div className="pemisah__pita">
        <div className="pemisah__baris" aria-hidden="true">{ulang}</div>
        {/* Satu baris kecil: nomor, nama section berikutnya, kalimat */}
        <div className="pemisah__isi">
          <p className="pemisah__nomor">
            <span>{pad(nomor)}</span> / {pad(total)} — Berikutnya: {nama}
          </p>
          <p className="pemisah__kalimat">{kalimat}</p>
        </div>
      </div>
    </div>
  );
}
