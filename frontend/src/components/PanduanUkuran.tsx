import { useEffect, useRef, useState } from "react";
import "./PanduanUkuran.css";

/*
  Modal "Panduan ukuran" di Detail Produk.
  Dua tabel data contoh: baju (S–XL, dalam cm) dan sepatu (40–46).
  Tab awal mengikuti jenis produk yang sedang dilihat. Esc / klik latar / tombol Tutup = tutup.
*/

type Jenis = "baju" | "sepatu";

// Data contoh. Ganti dengan ukuran asli dari pemasok nanti.
const BAJU = [
  { ukuran: "S", dada: "88–92", panjang: "66", bahu: "42", lengan: "58" },
  { ukuran: "M", dada: "94–98", panjang: "69", bahu: "44", lengan: "60" },
  { ukuran: "L", dada: "100–104", panjang: "72", bahu: "46", lengan: "62" },
  { ukuran: "XL", dada: "106–110", panjang: "75", bahu: "48", lengan: "63" },
];
const SEPATU = [
  { eu: "40", kaki: "25,0", uk: "6,5", us: "7" },
  { eu: "41", kaki: "25,7", uk: "7", us: "8" },
  { eu: "42", kaki: "26,3", uk: "8", us: "8,5" },
  { eu: "43", kaki: "27,0", uk: "9", us: "9,5" },
  { eu: "44", kaki: "27,7", uk: "9,5", us: "10" },
  { eu: "45", kaki: "28,3", uk: "10,5", us: "11" },
  { eu: "46", kaki: "29,0", uk: "11", us: "12" },
];

type Props = { awal: Jenis; ukuranDipilih?: string | null; tutup: () => void };

export default function PanduanUkuran({ awal, ukuranDipilih, tutup }: Props) {
  const [jenis, setJenis] = useState<Jenis>(awal);
  const tutupRef = useRef<HTMLButtonElement>(null);

  // Fokus ke tombol Tutup, kunci scroll halaman, Esc untuk menutup
  useEffect(() => {
    tutupRef.current?.focus();
    const lama = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const tekan = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    window.addEventListener("keydown", tekan);
    return () => {
      document.documentElement.style.overflow = lama;
      window.removeEventListener("keydown", tekan);
    };
  }, [tutup]);

  const sorot = (u: string) => (u === ukuranDipilih ? "is-dipilih" : undefined);

  return (
    <div className="panduan" role="dialog" aria-modal="true" aria-labelledby="panduan-judul">
      <button type="button" className="panduan__latar" aria-label="Tutup panduan ukuran" tabIndex={-1} onClick={tutup} />

      <div className="panduan__kartu">
        <div className="panduan__kepala">
          <div>
            <p className="halaman__label">Bantuan</p>
            <h2 id="panduan-judul" className="panduan__judul">Panduan ukuran</h2>
          </div>
          <button ref={tutupRef} type="button" className="panduan__tutup" onClick={tutup}>Tutup ×</button>
        </div>

        <div className="panduan__tab" role="tablist" aria-label="Jenis produk">
          <button type="button" role="tab" aria-selected={jenis === "baju"} onClick={() => setJenis("baju")}>Baju</button>
          <button type="button" role="tab" aria-selected={jenis === "sepatu"} onClick={() => setJenis("sepatu")}>Sepatu</button>
        </div>

        <div className="panduan__isi" role="tabpanel">
          {jenis === "baju" ? (
            <>
              <table className="panduan__tabel">
                <caption>Ukuran badan dalam sentimeter (cm)</caption>
                <thead>
                  <tr><th scope="col">Ukuran</th><th scope="col">Lingkar dada</th><th scope="col">Panjang badan</th><th scope="col">Lebar bahu</th><th scope="col">Panjang lengan</th></tr>
                </thead>
                <tbody>
                  {BAJU.map((b) => (
                    <tr key={b.ukuran} className={sorot(b.ukuran)}>
                      <th scope="row">{b.ukuran}</th><td>{b.dada}</td><td>{b.panjang}</td><td>{b.bahu}</td><td>{b.lengan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="panduan__tip">
                <strong>Cara mengukur:</strong> lingkarkan meteran di bagian dada paling lebar, di bawah ketiak.
                Kalau ukuranmu di antara dua ukuran, pilih yang lebih besar untuk potongan yang lebih longgar.
              </p>
            </>
          ) : (
            <>
              <table className="panduan__tabel">
                <caption>Panjang telapak kaki dalam sentimeter (cm)</caption>
                <thead>
                  <tr><th scope="col">Ukuran (EU)</th><th scope="col">Panjang kaki</th><th scope="col">UK</th><th scope="col">US</th></tr>
                </thead>
                <tbody>
                  {SEPATU.map((s) => (
                    <tr key={s.eu} className={sorot(s.eu)}>
                      <th scope="row">{s.eu}</th><td>{s.kaki}</td><td>{s.uk}</td><td>{s.us}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="panduan__tip">
                <strong>Cara mengukur:</strong> berdiri di atas kertas, tandai ujung tumit dan jari terpanjang, lalu ukur jaraknya.
                Ukur sore hari, saat kaki sedikit lebih besar.
              </p>
            </>
          )}
          <p className="panduan__catatan">Data contoh. Ukuran tiap model bisa sedikit berbeda.</p>
        </div>
      </div>
    </div>
  );
}
