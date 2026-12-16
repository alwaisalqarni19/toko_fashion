import { useEffect, useLayoutEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/*
  GrafikArea — grafik area SVG buatan sendiri (tanpa pustaka).
  - Garis halus + isian gradasi, garis bantu putus-putus dengan label nilai di kanan.
  - Sorot titik dengan mouse/jari atau panah kiri/kanan: titik penanda + gelembung tooltip putih.
  - Garis "tergambar" sekali saat pertama muncul (dimatikan bila prefers-reduced-motion).
  Lebar mengikuti kartu (ResizeObserver), jadi teks tidak ikut melar.
*/

export type Titik = { label: string; nilai: number; keterangan?: string };

type Props = {
  titik: Titik[];
  format: (n: number) => string; // nilai lengkap di tooltip
  formatSumbu: (n: number) => string; // nilai ringkas di sumbu
  tinggi?: number;
  labelAria: string;
};

const PAD = { kiri: 8, kanan: 58, atas: 18, bawah: 30 };

// Batas atas sumbu yang "bulat" (1, 2, 2.5, 5, 10 x 10^n)
function batasRapi(maks: number) {
  if (maks <= 0) return 1;
  const pangkat = 10 ** Math.floor(Math.log10(maks));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * pangkat >= maks) return k * pangkat;
  return 10 * pangkat;
}

// Kurva halus (Catmull–Rom -> Bézier), titik kontrol dijepit supaya tidak turun di bawah nol
function jalurHalus(p: [number, number][], bawah: number) {
  if (p.length < 2) return "";
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const t = 0.18;
    const c1y = Math.min(bawah, p1[1] + (p2[1] - p0[1]) * t);
    const c2y = Math.min(bawah, p2[1] - (p3[1] - p1[1]) * t);
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${c1y} ${p2[0] - (p3[0] - p1[0]) * t},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export default function GrafikArea({ titik, format, formatSumbu, tinggi = 250, labelAria }: Props) {
  const wadahRef = useRef<HTMLDivElement>(null);
  const [lebar, setLebar] = useState(640);
  const [aktif, setAktif] = useState<number | null>(null);
  const idGradasi = useId().replace(/:/g, "");

  // Ukur lebar kartu sebelum gambar pertama tampil (supaya SVG tidak sempat lebih lebar dari layar HP),
  // lalu ikuti perubahan ukuran
  useLayoutEffect(() => {
    const el = wadahRef.current!;
    setLebar(Math.max(260, el.clientWidth));
    const ro = new ResizeObserver(([e]) => setLebar(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Data baru (ganti rentang) -> sorotan kembali ke titik terakhir
  useEffect(() => setAktif(titik.length - 1), [titik]);

  const g = useMemo(() => {
    const maks = batasRapi(Math.max(...titik.map((t) => t.nilai), 0) * 1.08);
    const w = lebar - PAD.kiri - PAD.kanan;
    const h = tinggi - PAD.atas - PAD.bawah;
    const x = (i: number) => PAD.kiri + (titik.length <= 1 ? w / 2 : (i / (titik.length - 1)) * w);
    const y = (v: number) => PAD.atas + h - (v / maks) * h;
    const bawah = PAD.atas + h;
    const pts = titik.map((t, i) => [x(i), y(t.nilai)] as [number, number]);
    const garis = jalurHalus(pts, bawah);
    const area = pts.length ? `${garis} L${pts[pts.length - 1][0]},${bawah} L${pts[0][0]},${bawah} Z` : "";
    const sumbu = [0, 0.25, 0.5, 0.75, 1].map((k) => ({ y: y(maks * k), label: formatSumbu(maks * k) }));
    // Sekitar 6 label tanggal yang tersebar rata
    const langkah = Math.max(1, Math.ceil(titik.length / 6));
    const labelX = titik.map((t, i) => ({ x: x(i), label: t.label, tampil: i % langkah === 0 || i === titik.length - 1 }))
      .filter((l, i, arr) => l.tampil && !(i === arr.length - 1 && i % langkah !== 0 && i - Math.floor(i / langkah) * langkah < langkah / 2));
    return { pts, garis, area, sumbu, labelX, bawah, x };
  }, [titik, lebar, tinggi, formatSumbu]);

  function sorotDariPointer(e: PointerEvent<SVGSVGElement>) {
    const kotak = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - kotak.left;
    let terdekat = 0;
    g.pts.forEach((p, i) => {
      if (Math.abs(p[0] - px) < Math.abs(g.pts[terdekat][0] - px)) terdekat = i;
    });
    setAktif(terdekat);
  }

  function tombol(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowLeft") setAktif((a) => Math.max(0, (a ?? titik.length - 1) - 1));
    else if (e.key === "ArrowRight") setAktif((a) => Math.min(titik.length - 1, (a ?? 0) + 1));
    else return;
    e.preventDefault();
  }

  const p = aktif !== null ? g.pts[aktif] : null;
  const t = aktif !== null ? titik[aktif] : null;
  // Gelembung di atas titik; dijaga tetap di dalam kartu
  const gelembungX = p ? Math.min(Math.max(p[0], 80), lebar - PAD.kanan - 40) : 0;

  return (
    <div className="grafik-area" ref={wadahRef}>
      <svg
        width={lebar}
        height={tinggi}
        viewBox={`0 0 ${lebar} ${tinggi}`}
        role="img"
        aria-label={labelAria}
        tabIndex={0}
        onPointerMove={sorotDariPointer}
        onPointerDown={sorotDariPointer}
        onKeyDown={tombol}
      >
        <defs>
          <linearGradient id={`ga-${idGradasi}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--admin-aksen)" stopOpacity=".38" />
            <stop offset="100%" stopColor="var(--admin-aksen)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Garis bantu putus-putus + label nilai di kanan */}
        {g.sumbu.map((s, i) => (
          <g key={i}>
            <line x1={PAD.kiri} x2={lebar - PAD.kanan + 6} y1={s.y} y2={s.y} className="grafik__bantu" />
            <text x={lebar - PAD.kanan + 12} y={s.y + 4} className="grafik__sumbu">{s.label}</text>
          </g>
        ))}

        <path d={g.area} fill={`url(#ga-${idGradasi})`} className="grafik-area__isi" />
        <path d={g.garis} pathLength={1} className="grafik-area__garis" />

        {/* Label tanggal */}
        {g.labelX.map((l) => (
          <text key={l.label + l.x} x={l.x} y={tinggi - 8} textAnchor="middle" className="grafik__sumbu">{l.label}</text>
        ))}

        {/* Penanda titik tersorot */}
        {p && (
          <g className="grafik-area__penanda">
            <line x1={p[0]} x2={p[0]} y1={p[1]} y2={g.bawah} className="grafik__bantu grafik__bantu--tegas" />
            <circle cx={p[0]} cy={p[1]} r="11" className="grafik-area__halo" />
            <circle cx={p[0]} cy={p[1]} r="5" className="grafik-area__titik" />
          </g>
        )}
      </svg>

      {/* Gelembung tooltip putih */}
      {p && t && (
        <div className="grafik-gelembung" style={{ left: gelembungX, top: p[1] }} role="status">
          <span>{t.keterangan ?? t.label}</span>
          <strong>{format(t.nilai)}</strong>
        </div>
      )}
    </div>
  );
}
