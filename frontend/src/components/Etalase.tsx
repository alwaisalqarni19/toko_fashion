import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Produk } from "../data/produk";
import { formatRupiah } from "../data/format";
import { kurangiGerak } from "../animations/scroll";
import TombolHati from "./TombolHati";
import { RatingKecil } from "./Bintang";
import { formatRata } from "../layanan/ulasanApi";
import { useRingkasanSemua } from "../hooks/useUlasan";
import "./Etalase.css";

/*
  Etalase — satu rak produk (dipakai berulang di halaman Rak, satu per kategori).
  - Produk berdiri di atas rak tipis berbayang.
  - Tombol Acak mengocok urutan; pilihan kerapatan mengubah jumlah kolom.
    Keduanya dianimasikan dengan teknik FLIP (produk meluncur ke tempat barunya).
  - Hover: produk terangkat, nama & harga muncul. Klik membuka Detail Produk.
  - Saat pertama terlihat, produk "turun" ke rak satu per satu.
*/

type Props = {
  id: string; // id section (tujuan tab di halaman Rak)
  eyebrow: string;
  judul: ReactNode;
  produk: Produk[];
  rasio?: string; // rasio kotak tiap produk, mis. "4 / 3" untuk sepatu, "3 / 4" untuk baju
  bayanganSendiri?: Set<string>; // id produk yang fotonya membawa bayangan sendiri (lihat CSS .ada-bayangan)
  berbingkai?: boolean; // foto berlatar (bukan transparan) ditampilkan dalam bingkai kartu
};

// Tiga pilihan kerapatan. Jumlah kolom sebenarnya per lebar layar diatur di CSS.
const KERAPATAN = [
  { kunci: "renggang", label: "Renggang", batang: 2 },
  { kunci: "sedang", label: "Sedang", batang: 3 },
  { kunci: "rapat", label: "Rapat", batang: 4 },
] as const;
type Kerapatan = (typeof KERAPATAN)[number]["kunci"];

// Kocok acak (Fisher–Yates); pastikan hasilnya beda dari urutan sekarang
function kocok<T>(arr: T[]): T[] {
  const a = arr.slice();
  do {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  } while (a.length > 1 && a.every((x, i) => x === arr[i]));
  return a;
}

export default function Etalase({ id, eyebrow, judul, produk, rasio = "4 / 3", bayanganSendiri, berbingkai = false }: Props) {
  const [urutan, setUrutan] = useState(produk);
  const rating = useRingkasanSemua(); // rating kecil di kartu (tersembunyi kalau belum ada ulasan)
  const [sumber, setSumber] = useState(produk); // daftar dari halaman (sudah difilter & diurutkan)
  const [rapat, setRapat] = useState<Kerapatan>("rapat");
  const [terlihat, setTerlihat] = useState(false);
  const [masukSelesai, setMasukSelesai] = useState(false); // animasi turun-ke-rak pertama sudah lewat
  const rootRef = useRef<HTMLElement>(null);
  const posLama = useRef<Map<string, DOMRect>>(new Map());

  // Catat posisi setiap produk sebelum urutan/kerapatan berubah (langkah "First" FLIP)
  function catatPosisi() {
    posLama.current.clear();
    rootRef.current?.querySelectorAll<HTMLElement>("[data-id]").forEach((el) => {
      posLama.current.set(el.dataset.id!, el.getBoundingClientRect());
    });
  }

  // Filter/urutan di halaman Koleksi berubah -> pakai daftar baru.
  // Posisi dicatat di sini karena layar masih menampilkan susunan lama.
  if (produk !== sumber) {
    catatPosisi();
    setSumber(produk);
    setUrutan(produk);
  }

  // Setelah DOM diperbarui: geser balik ke posisi lama, lalu animasikan ke posisi baru
  useLayoutEffect(() => {
    if (posLama.current.size === 0 || kurangiGerak()) return;
    rootRef.current?.querySelectorAll<HTMLElement>("[data-id]").forEach((el, i) => {
      const lama = posLama.current.get(el.dataset.id!);
      if (!lama) {
        // Produk yang baru muncul karena filter: membesar pelan dari rak
        el.animate(
          [{ opacity: 0, transform: "translateY(-24px) scale(.85)" }, { opacity: 1, transform: "none" }],
          { duration: 480, delay: 120 + i * 18, easing: "cubic-bezier(.3,1.25,.5,1)", fill: "backwards" }
        );
        return;
      }
      const baru = el.getBoundingClientRect();
      const dx = lama.left - baru.left;
      const dy = lama.top - baru.top;
      const sk = lama.width / baru.width;
      if (!dx && !dy && sk === 1) return;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sk})` },
          { offset: 0.5, transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 30}px) scale(${(sk + 1) / 2})` },
          { transform: "none" },
        ],
        { duration: 620, delay: i * 18, easing: "cubic-bezier(.3,1.25,.5,1)", fill: "backwards" }
      );
    });
    posLama.current.clear();
  }, [urutan, rapat]);

  // Animasi masuk: produk turun ke rak saat etalase mulai terlihat
  useEffect(() => {
    const el = rootRef.current!;
    if (kurangiGerak() || !("IntersectionObserver" in window)) {
      setTerlihat(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setTerlihat(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Setelah animasi masuk selesai, matikan animasi CSS-nya supaya produk yang muncul
  // belakangan (karena filter) tidak ikut menunggu jeda animasi masuk
  useEffect(() => {
    if (!terlihat) return;
    const t = window.setTimeout(() => setMasukSelesai(true), 900 + urutan.length * 55);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terlihat]);

  const kelas = `etalase rapat-${rapat}${terlihat ? " is-terlihat" : ""}${masukSelesai ? " sudah-masuk" : ""}${berbingkai ? " berbingkai" : ""}`;

  return (
    <section ref={rootRef} id={id} className={kelas} aria-labelledby={`${id}-judul`} style={{ "--rasio": rasio } as CSSProperties}>
      <div className="etalase__kepala">
        <div>
          <p className="etalase__eyebrow">{eyebrow}</p>
          <h2 className="etalase__judul" id={`${id}-judul`}>
            {judul}
            <sup className="etalase__jumlah">({urutan.length})</sup>
          </h2>
        </div>

        <div className="etalase__alat">
          <button
            type="button"
            className="etalase__acak"
            onClick={() => {
              catatPosisi();
              setUrutan((u) => kocok(u));
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7h3.5c2 0 3.2.9 4.3 2.6l2.4 3.8c1.1 1.7 2.3 2.6 4.3 2.6H21M3 17h3.5c1.4 0 2.4-.4 3.2-1.3M14 8.3c.8-.9 1.8-1.3 3.2-1.3H21M18 4l3 3-3 3M18 14l3 3-3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Acak
          </button>

          <div className="etalase__rapat" role="radiogroup" aria-label="Kerapatan kolom">
            {KERAPATAN.map((k) => (
              <button
                key={k.kunci}
                type="button"
                role="radio"
                aria-checked={rapat === k.kunci}
                aria-label={k.label}
                title={k.label}
                onClick={() => {
                  if (rapat === k.kunci) return;
                  catatPosisi();
                  setRapat(k.kunci);
                }}
              >
                {/* Ikon: sejumlah batang tegak = gambaran jumlah kolom */}
                <span className="etalase__ikon" aria-hidden="true">
                  {Array.from({ length: k.batang }, (_, i) => <i key={i}></i>)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <ul className="etalase__rak">
        {urutan.map((p, i) => (
          <li key={p.id} className="etalase__sel" style={{ "--i": i } as CSSProperties}>
            {/* Semua gerak (masuk, acak, hover) dipasang di <img> saja: kalau induknya ikut
                bertransformasi, mix-blend-mode tidak lagi menyatu dengan latar pasir */}
            <Link
              to={`/produk/${p.id}`}
              className={"etalase__produk" + (bayanganSendiri?.has(p.id) ? " ada-bayangan" : "")}
              aria-label={`${p.nama}, ${formatRupiah(p.harga)}${rating.get(p.id) ? `, rating ${formatRata(rating.get(p.id)!.rata)} dari 5` : ""}`}
            >
              <img src={p.gambar} alt="" data-id={p.id} loading="lazy" decoding="async" draggable={false} />
            </Link>
            {/* Simpan ke favorit (di atas lapisan klik kartu) */}
            <span className="etalase__hati"><TombolHati id={p.id} nama={p.nama} /></span>
            <span className="etalase__bayangan" aria-hidden="true"></span>
            <span className="etalase__papan" aria-hidden="true"></span>
            <span className="etalase__info" aria-hidden="true">
              <span className="etalase__nama">{p.nama}</span>
              <span className="etalase__harga">{formatRupiah(p.harga)}</span>
              {rating.get(p.id) && <RatingKecil rata={rating.get(p.id)!.rata} jumlah={rating.get(p.id)!.jumlah} kelas="etalase__rating" />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
