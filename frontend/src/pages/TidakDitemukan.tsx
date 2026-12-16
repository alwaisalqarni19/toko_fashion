import { Link, useLocation } from "react-router-dom";
import { useJudul } from "../hooks/useJudul";
import Logo from "../components/Logo";
import "./Halaman.css";

/*
  Halaman 404 — dipakai rute "*" (alamat yang tidak ada).
  Ilustrasi: gantungan baju kosong yang berayun pelan, angka 404 besar, dua tombol.
*/
export default function TidakDitemukan() {
  const { pathname } = useLocation();
  useJudul("Halaman tidak ditemukan", "Halaman yang kamu cari tidak ada. Kembali ke beranda atau lihat koleksi.");

  return (
    <main className="halaman">
      <div className="halaman__isi tak-ada">
        <Logo jenis="utama" warna="mocha" className="halaman__logo" />
        {/* Gantungan kosong: bajunya "sedang keluar" */}
        <svg className="tak-ada__gantungan" viewBox="0 0 220 150" aria-hidden="true">
          <line x1="0" y1="8" x2="220" y2="8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity=".35" />
          <g className="tak-ada__ayun">
            <path d="M110 8v14a9 9 0 1 1-9 9" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M110 40 22 96a6 6 0 0 0 3 11h170a6 6 0 0 0 3-11L110 40" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
            <circle cx="110" cy="40" r="5" fill="var(--aksen)" />
          </g>
        </svg>

        <p className="tak-ada__angka">404</p>
        <p className="halaman__script">bajunya lagi keluar</p>
        <h1 className="tak-ada__judul">Halaman ini tidak ada</h1>
        <p className="tak-ada__teks">
          Alamat <code>{pathname}</code> tidak ditemukan. Mungkin salah ketik, atau halamannya sudah dipindah.
        </p>
        <div className="tak-ada__aksi">
          <Link to="/" className="tombol-pink">Kembali ke beranda</Link>
          <Link to="/koleksi" className="tombol-garis">Lihat koleksi</Link>
        </div>
      </div>
    </main>
  );
}
