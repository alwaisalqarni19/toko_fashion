import { Fragment } from "react";
import { Link } from "react-router-dom";
import { MENU, NAMA_TOKO, SLOGAN, TAHUN } from "../data/toko";
import { scrollKeSection } from "../animations/scroll";
import Logo from "./Logo";
import "./Footer.css";

// Footer: blok gelap Mocha Green dengan teks Soft Sand
// Tautan ke section Beranda. Di Beranda: scroll halus. Di halaman lain: biarkan link membuka Beranda.
function TautanSection({ label, tujuan }: { label: string; tujuan: string }) {
  return (
    <a
      href={"/#" + tujuan}
      onClick={(e) => {
        if (window.location.pathname === "/") {
          e.preventDefault();
          scrollKeSection(tujuan);
        }
      }}
    >
      {label}
    </a>
  );
}

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__atas">
        <div>
          {/* Logo bertumpuk versi sand (latar footer Mocha Green) */}
          <Logo jenis="utama" warna="sand" className="footer__logo" />
          <p className="footer__slogan">
            {SLOGAN} <span className="footer__script">Selamat berbelanja!</span>
          </p>
        </div>

        <div className="footer__kolom">
        <nav className="footer__menu" aria-label="Menu footer">
          <p className="footer__judul-kolom">Jelajahi</p>
          {MENU.map((item) =>
            item.ke ? (
              <Fragment key={item.label}>
                <Link to={item.ke}>{item.label}</Link>
                {item.anak?.filter((a) => a.ke).map((a) => <Link key={a.label} to={a.ke!}>{a.label}</Link>)}
              </Fragment>
            ) : (
              <Fragment key={item.label}>
                <TautanSection label={item.label} tujuan={item.tujuan!} />
                {/* Anak menu Koleksi yang menuju section Beranda ditaruh sesuai urutan section (Kacamata setelah Tas) */}
                {item.tujuan === "tas" &&
                  MENU.flatMap((m) => m.anak ?? []).filter((a) => a.tujuan).map((a) => <TautanSection key={a.label} label={a.label} tujuan={a.tujuan!} />)}
              </Fragment>
            )
          )}
        </nav>

        {/* Kolom kedua: halaman pendukung (Kelompok D) */}
        <nav className="footer__menu" aria-label="Bantuan & akun">
          <p className="footer__judul-kolom">Bantuan</p>
          <Link to="/tentang">Tentang kami</Link>
          <Link to="/kontak">Kontak</Link>
          <Link to="/favorit">Favorit</Link>
          <Link to="/pesanan-saya">Pesanan saya</Link>
        </nav>
        </div>
      </div>

      <p className="footer__bawah">
        © {TAHUN} {NAMA_TOKO}. Semua hak dilindungi.
      </p>
    </footer>
  );
}
