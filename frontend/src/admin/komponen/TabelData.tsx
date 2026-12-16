import type { ReactNode } from "react";

/*
  TabelData — tabel admin sederhana yang dipakai ulang (produk, pesanan, pelanggan).
  - Kolom bisa diurutkan: klik judul kolom (aria-sort untuk pembaca layar).
  - Di HP tabel bisa digeser ke samping (pembungkus overflow-x).
  - Halaman per N baris dengan tombol Sebelumnya / nomor / Berikutnya.
*/

export type Kolom<T> = {
  kunci: string;
  judul: string;
  isi: (baris: T) => ReactNode;
  urut?: boolean; // kolom ini bisa diurutkan
  kelas?: string; // mis. "angka" (rata kanan)
};

type Props<T> = {
  kolom: Kolom<T>[];
  data: T[]; // data halaman ini saja
  kunciBaris: (baris: T) => string;
  urut?: { kolom: string; arah: "naik" | "turun" };
  ubahUrut?: (kolom: string) => void;
  halaman: number;
  totalHalaman: number;
  totalData: number;
  perHalaman: number;
  pindahHalaman: (h: number) => void;
  kosong: ReactNode;
  labelAria: string;
  kelasBaris?: (baris: T) => string | undefined;
};

// Nomor halaman yang ditampilkan: pertama, terakhir, dan sekitar halaman sekarang
function nomorHalaman(sekarang: number, total: number): (number | "…")[] {
  const set = new Set([1, total, sekarang - 1, sekarang, sekarang + 1].filter((n) => n >= 1 && n <= total));
  const urut = [...set].sort((a, b) => a - b);
  const hasil: (number | "…")[] = [];
  urut.forEach((n, i) => {
    if (i > 0 && n - urut[i - 1] > 1) hasil.push("…");
    hasil.push(n);
  });
  return hasil;
}

export default function TabelData<T>(p: Props<T>) {
  const dari = p.totalData === 0 ? 0 : (p.halaman - 1) * p.perHalaman + 1;
  const sampai = Math.min(p.halaman * p.perHalaman, p.totalData);

  return (
    <div className="admin-tabel">
      <div className="admin-tabel__gulir">
        <table aria-label={p.labelAria}>
          <thead>
            <tr>
              {p.kolom.map((k) => {
                const aktif = p.urut?.kolom === k.kunci;
                const ariaSort = aktif ? (p.urut!.arah === "naik" ? "ascending" : "descending") : undefined;
                return (
                  <th key={k.kunci} scope="col" className={k.kelas} aria-sort={ariaSort}>
                    {k.urut && p.ubahUrut ? (
                      <button type="button" className={"admin-tabel__urut" + (aktif ? " is-aktif" : "")} onClick={() => p.ubahUrut!(k.kunci)}>
                        {k.judul}
                        <span aria-hidden="true">{aktif ? (p.urut!.arah === "naik" ? "↑" : "↓") : "↕"}</span>
                      </button>
                    ) : (
                      k.judul
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {p.data.length === 0 ? (
              <tr>
                <td colSpan={p.kolom.length} className="admin-tabel__kosong">{p.kosong}</td>
              </tr>
            ) : (
              p.data.map((b) => (
                <tr key={p.kunciBaris(b)} className={p.kelasBaris?.(b)}>
                  {p.kolom.map((k) => (
                    <td key={k.kunci} className={k.kelas}>{k.isi(b)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="admin-tabel__kaki">
        <span className="admin-redup">
          Menampilkan {dari}–{sampai} dari {p.totalData}
        </span>
        {p.totalHalaman > 1 && (
          <nav className="admin-halaman-nav" aria-label="Halaman">
            <button type="button" onClick={() => p.pindahHalaman(p.halaman - 1)} disabled={p.halaman <= 1}>
              ‹ Sebelumnya
            </button>
            {nomorHalaman(p.halaman, p.totalHalaman).map((n, i) =>
              n === "…" ? (
                <span key={"t" + i} aria-hidden="true">…</span>
              ) : (
                <button key={n} type="button" aria-current={n === p.halaman ? "page" : undefined} onClick={() => p.pindahHalaman(n)}>
                  {n}
                </button>
              )
            )}
            <button type="button" onClick={() => p.pindahHalaman(p.halaman + 1)} disabled={p.halaman >= p.totalHalaman}>
              Berikutnya ›
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
