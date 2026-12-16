import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ambilProdukRatingTertinggi, ambilUlasanProduk, formatRata, MIN_ULASAN_TERTINGGI, type ProdukRating, type Ulasan } from "../layanan/ulasanApi";
import { useVersiUlasan } from "../hooks/useUlasan";
import PemisahSection from "../components/PemisahSection";
import { formatRupiah } from "../data/format";
import { kurangiGerak } from "../animations/scroll";
import { BarisBintang } from "../components/Bintang";
import "./RatingTertinggi.css";

gsap.registerPlugin(ScrollTrigger);

/*
  Section "Rating Tertinggi" di Beranda (setelah semua koleksi, sebelum Cerita).
  Data dari ulasanApi.ambilProdukRatingTertinggi (rata-rata tertinggi, minimal 2 ulasan; seri -> ulasan terbanyak).
  Tampilannya seperti papan peringkat: nomor besar, foto di atas kartu pasir, bintang, satu kutipan ulasan
  terbaik, dan tombol ke halaman produk.
  Belum ada produk yang memenuhi syarat -> tidak merender apa pun (termasuk pemisahnya), dan onAda(false)
  memberi tahu Beranda supaya penomoran section ikut menyesuaikan.
*/

type Props = { nomor: number; total: number; onAda: (ada: boolean) => void };

export default function RatingTertinggi({ nomor, total, onAda }: Props) {
  const versi = useVersiUlasan();
  const [daftar, setDaftar] = useState<ProdukRating[] | null>(null);

  // Muat ulang tiap ada ulasan baru / diubah / dihapus
  useEffect(() => {
    let aktif = true;
    ambilProdukRatingTertinggi(6).then((d) => {
      if (!aktif) return;
      setDaftar(d);
      onAda(d.length > 0);
    });
    return () => {
      aktif = false;
    };
  }, [versi, onAda]);

  if (!daftar || daftar.length === 0) return null;
  return (
    <>
      <PemisahSection nomor={nomor} total={total} nama="Rating Tertinggi" kalimat="pilihan para pembeli" />
      <PapanRating daftar={daftar} />
    </>
  );
}

function PapanRating({ daftar }: { daftar: ProdukRating[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const [kutipan, setKutipan] = useState<Record<string, Ulasan | undefined>>({});

  // Satu kutipan per produk: ulasan dengan bintang tertinggi, lalu yang terbaru
  useEffect(() => {
    let aktif = true;
    Promise.all(daftar.map((d) => ambilUlasanProduk(d.produk.id))).then((semua) => {
      if (!aktif) return;
      const hasil: Record<string, Ulasan | undefined> = {};
      semua.forEach((u, i) => (hasil[daftar[i].produk.id] = [...u].sort((a, b) => b.bintang - a.bintang)[0]));
      setKutipan(hasil);
    });
    return () => {
      aktif = false;
    };
  }, [daftar]);

  // Masuk saat di-scroll: baris naik satu per satu, nomor peringkat bergeser dari kiri
  useEffect(() => {
    const root = rootRef.current;
    // Section ini muncul setelah data dimuat: hitung ulang posisi pemicu scroll section di bawahnya (Cerita)
    ScrollTrigger.refresh();
    if (!root || kurangiGerak()) return;
    const ctx = gsap.context(() => {
      gsap.from(".rt__kepala > *", { y: 24, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: root, start: "top 75%", once: true } });
      gsap.utils.toArray<HTMLElement>(".rt__baris").forEach((baris) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: baris, start: "top 88%", once: true } });
        tl.from(baris, { y: 36, opacity: 0, duration: 0.7, ease: "power3.out" })
          .from(baris.querySelector(".rt__nomor"), { xPercent: -30, opacity: 0, duration: 0.7, ease: "power3.out" }, 0.05)
          .from(baris.querySelector(".rt__foto img"), { y: 18, rotate: -6, duration: 0.9, ease: "back.out(1.6)" }, 0.1);
      });
    }, root);
    return () => ctx.revert();
  }, [daftar.length]);

  return (
    <section id="rating-tertinggi" className="rt" ref={rootRef} aria-labelledby="rt-judul">
      <div className="rt__kepala">
        <p className="rt__eyebrow">Pilihan pembeli</p>
        <h2 className="rt__judul" id="rt-judul">Rating tertinggi</h2>
        <p className="rt__script">kata mereka yang sudah pakai</p>
        <p className="rt__catatan">
          Diurutkan dari rata-rata bintang. Hanya produk dengan minimal {MIN_ULASAN_TERTINGGI} ulasan dari pembeli terverifikasi.
        </p>
      </div>

      <ol className="rt__daftar">
        {daftar.map(({ produk: p, rata, jumlah }, i) => {
          const k = kutipan[p.id];
          return (
            <li key={p.id} className="rt__baris">
              <span className="rt__nomor" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <Link to={`/produk/${p.id}`} className="rt__foto" tabIndex={-1} aria-hidden="true">
                <img src={p.gambar} alt="" loading="lazy" decoding="async" />
              </Link>
              <div className="rt__isi">
                <h3 className="rt__nama">
                  <span className="sr-only">Peringkat {i + 1}: </span>
                  {p.nama}
                </h3>
                <p className="rt__nilai">
                  <BarisBintang nilai={rata} ukuran={15} />
                  <span>
                    <b>{formatRata(rata)}</b> dari {jumlah} ulasan
                  </span>
                </p>
                {k && (
                  <blockquote className="rt__kutipan">
                    <p>{k.komentar}</p>
                    <footer>{k.namaPengguna}</footer>
                  </blockquote>
                )}
              </div>
              <div className="rt__aksi">
                <span className="rt__harga">{formatRupiah(p.harga)}</span>
                <Link to={`/produk/${p.id}`} className="rt__tombol" aria-label={`Lihat produk ${p.nama}`}>
                  Lihat produk <span aria-hidden="true">→</span>
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
