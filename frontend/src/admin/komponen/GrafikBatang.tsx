import { useLayoutEffect, useRef, useState } from "react";

/*
  GrafikBatang — grafik batang SVG buatan sendiri.
  Satu batang disorot (warna aksen + label pil di atasnya), batang lain redup.
  Bawaan: batang `sorotAwal` (mis. bulan berjalan); disorot/diketuk = pindah sorotan.
  Batang "tumbuh" dari bawah sekali saat muncul (dimatikan bila prefers-reduced-motion).
*/

export type Batang = { label: string; nilai: number };

type Props = {
  data: Batang[];
  sorotAwal: number;
  format: (n: number) => string;
  tinggi?: number;
  labelAria: string;
};

const PAD = { atas: 40, bawah: 30, sisi: 6 };

export default function GrafikBatang({ data, sorotAwal, format, tinggi = 250, labelAria }: Props) {
  const wadahRef = useRef<HTMLDivElement>(null);
  const [lebar, setLebar] = useState(360);
  const [sorot, setSorot] = useState(sorotAwal);

  // Ukur lebar kartu sebelum gambar pertama tampil (supaya SVG tidak sempat lebih lebar dari layar HP),
  // lalu ikuti perubahan ukuran
  useLayoutEffect(() => {
    const el = wadahRef.current!;
    setLebar(Math.max(220, el.clientWidth));
    const ro = new ResizeObserver(([e]) => setLebar(Math.max(220, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maks = Math.max(...data.map((d) => d.nilai), 1);
  const h = tinggi - PAD.atas - PAD.bawah;
  const kolom = (lebar - PAD.sisi * 2) / data.length;
  const lebarBatang = Math.min(kolom * 0.72, 64);

  return (
    <div className="grafik-batang" ref={wadahRef} onPointerLeave={() => setSorot(sorotAwal)}>
      <svg width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} role="img" aria-label={labelAria}>
        {data.map((d, i) => {
          const tinggiBatang = Math.max(4, (d.nilai / maks) * h);
          const x = PAD.sisi + i * kolom + (kolom - lebarBatang) / 2;
          const y = PAD.atas + h - tinggiBatang;
          const aktif = i === sorot;
          return (
            <g
              key={d.label}
              className={"grafik-batang__grup" + (aktif ? " is-sorot" : "")}
              style={{ "--i": i } as React.CSSProperties}
              onPointerEnter={() => setSorot(i)}
              onClick={() => setSorot(i)}
            >
              {/* Area klik selebar kolom */}
              <rect x={PAD.sisi + i * kolom} y={0} width={kolom} height={tinggi} fill="transparent" />
              <rect x={x} y={y} width={lebarBatang} height={tinggiBatang} rx={10} className="grafik-batang__batang" />
              {aktif ? (
                <g className="grafik-batang__pil">
                  <rect x={x + lebarBatang / 2 - 26} y={y - 32} width={52} height={24} rx={12} />
                  <text x={x + lebarBatang / 2} y={y - 16} textAnchor="middle">{format(d.nilai)}</text>
                </g>
              ) : (
                <text x={x + lebarBatang / 2} y={y - 10} textAnchor="middle" className="grafik__sumbu">{format(d.nilai)}</text>
              )}
              <text x={x + lebarBatang / 2} y={tinggi - 8} textAnchor="middle" className={"grafik__sumbu" + (aktif ? " grafik__sumbu--tegas" : "")}>{d.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
