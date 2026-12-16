import { Link } from "react-router-dom";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";

// Alamat /admin/... yang tidak dikenal (semua halaman admin tahap 1–5 sudah ada)
export default function SegeraHadir() {
  useJudul("Halaman admin tidak ditemukan");
  return (
    <div className="admin-halaman">
      <h1 className="admin-judul">Tidak ditemukan</h1>
      <KartuAdmin judul="Halaman tidak ada">
        <p className="admin-redup">Alamat admin ini tidak dikenal.</p>
        <Link to="/admin" className="admin-tombol admin-tombol--aksen" style={{ marginTop: 16 }}>Kembali ke dasbor</Link>
      </KartuAdmin>
    </div>
  );
}
