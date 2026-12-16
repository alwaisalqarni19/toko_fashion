import type { CSSProperties } from "react";
import { formatRata } from "../layanan/ulasanApi";
import "./Bintang.css";

/*
  Bintang rating (SVG, tanpa emoji).
  - <BarisBintang nilai={4.3} />  lima bintang, terisi sebagian sesuai nilai (untuk ringkasan & ulasan)
  - <RatingKecil rata={4.7} jumlah={3} />  satu bintang + angka, untuk kartu produk
*/

// Bintang lima sudut dengan ujung sedikit membulat
export const JALUR_BINTANG = "M12 2.6l2.75 5.9 6.45.78-4.76 4.43 1.23 6.38L12 16.95 6.33 20.1l1.23-6.38L2.8 9.28l6.45-.78z";

export function BarisBintang({ nilai, ukuran = 16, label }: { nilai: number; ukuran?: number; label?: string }) {
  return (
    <span className="bintang-baris" style={{ "--ukuran": `${ukuran}px` } as CSSProperties} role="img" aria-label={label ?? `${formatRata(nilai)} dari 5 bintang`}>
      {/* Tiap bintang diisi sendiri-sendiri: 4,5 = empat penuh + satu setengah */}
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="bintang-baris__satu" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="bintang-baris__kosong"><path d={JALUR_BINTANG} /></svg>
          <span className="bintang-baris__isi" style={{ width: `${Math.max(0, Math.min(1, nilai - i)) * 100}%` }}>
            <svg viewBox="0 0 24 24"><path d={JALUR_BINTANG} /></svg>
          </span>
        </span>
      ))}
    </span>
  );
}

export function RatingKecil({ rata, jumlah, kelas = "" }: { rata: number; jumlah: number; kelas?: string }) {
  if (jumlah === 0) return null;
  return (
    <span className={"rating-kecil " + kelas} aria-label={`Rating ${formatRata(rata)} dari 5, ${jumlah} ulasan`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={JALUR_BINTANG} /></svg>
      <span aria-hidden="true">
        <b>{formatRata(rata)}</b> ({jumlah})
      </span>
    </span>
  );
}
