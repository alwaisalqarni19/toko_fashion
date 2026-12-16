import RodaSepatu from "./RodaSepatu";

/*
  Section 6 — Sepatu: roda busur (RodaSepatu).
  Rak "semua sepatu" ada di halaman Koleksi (/koleksi), bukan di Beranda.
*/
export default function Sepatu() {
  return (
    <section id="sepatu" className="sepatu" aria-label="Koleksi sepatu" style={{ scrollMarginTop: "var(--tinggi-navbar)" }}>
      <RodaSepatu />
    </section>
  );
}
