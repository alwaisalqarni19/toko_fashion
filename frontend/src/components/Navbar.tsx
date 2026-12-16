import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { MENU } from "../data/toko";
import Logo from "./Logo";
import { scrollKeSection } from "../animations/scroll";
import { useKeranjang } from "../context/KeranjangContext";
import Pencarian from "./Pencarian";
import { useAkun } from "../context/AkunContext";
import { useFavorit } from "../context/FavoritContext";
import "./Navbar.css";

export default function Navbar() {
  const [terbuka, setTerbuka] = useState(false); // menu HP terbuka/tertutup
  const [cariTerbuka, setCariTerbuka] = useState(false); // panel pencarian
  const [subTerbuka, setSubTerbuka] = useState(false); // submenu Koleksi (desktop)
  const lokasi = useLocation();

  // Pindah halaman = panel cari ditutup
  useEffect(() => {
    setCariTerbuka(false);
    setSubTerbuka(false);
  }, [lokasi.pathname, lokasi.search]);

  // Tombol "/" membuka pencarian (kecuali sedang mengetik di kotak isian lain)
  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      const t = e.target;
      if (e.key !== "/" || (t instanceof Element && t.closest("input, textarea, select, [contenteditable]"))) return;
      e.preventDefault();
      setTerbuka(false);
      setCariTerbuka(true);
    }
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);
  const navigasi = useNavigate();

  const { jumlahBarang: jumlahKeranjang } = useKeranjang();
  const { pengguna } = useAkun();
  const { ids: favorit } = useFavorit();

  function klikMenu(tujuan: string) {
    setTerbuka(false);
    if (lokasi.pathname === "/") {
      scrollKeSection(tujuan);
    } else {
      // Dari halaman lain: kembali ke Beranda, lalu Beranda yang scroll ke #tujuan
      navigasi("/#" + tujuan);
    }
  }

  return (
    <header className="navbar">
      {/* Logo ke "/". Kalau sudah di Beranda: cukup gulir halus ke atas.
          Latar navbar selalu Soft Sand, jadi dipakai versi mocha; kalau suatu saat navbar
          berlatar gelap, cukup ganti warna="sand". */}
      <Link
        to="/"
        className="navbar__logo"
        onClick={(e) => {
          if (lokasi.pathname === "/") {
            e.preventDefault();
            klikMenu("beranda");
          } else setTerbuka(false);
        }}
      >
        <Logo jenis="horizontal" warna="mocha" />
      </Link>

      <nav
        id="menu-utama"
        className={"navbar__menu" + (terbuka ? " is-terbuka" : "")}
        aria-label="Menu utama"
      >
        {MENU.map((item) =>
          item.anak ? (
            // Menu dengan submenu (Koleksi -> Mix & Match): dropdown di desktop, baris menjorok di menu HP
            <div
              key={item.label}
              className={"navbar__grup" + (subTerbuka ? " is-terbuka" : "")}
              onMouseLeave={() => setSubTerbuka(false)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setSubTerbuka(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && subTerbuka) {
                  setSubTerbuka(false);
                  (e.currentTarget.querySelector(".navbar__panah") as HTMLElement | null)?.focus();
                }
              }}
            >
              <Link
                to={item.ke!}
                className="navbar__link"
                aria-current={lokasi.pathname === item.ke ? "page" : undefined}
                onClick={() => setTerbuka(false)}
              >
                {item.label}
              </Link>
              <button
                type="button"
                className="navbar__panah"
                aria-expanded={subTerbuka}
                aria-controls={"sub-" + item.label}
                aria-label={`Menu lain di ${item.label}`}
                onClick={() => setSubTerbuka((b) => !b)}
              >
                <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <div className="navbar__sub" id={"sub-" + item.label}>
                {item.anak.map((a) =>
                  a.ke ? (
                    <Link
                      key={a.label}
                      to={a.ke}
                      className="navbar__link navbar__sublink"
                      aria-current={lokasi.pathname === a.ke ? "page" : undefined}
                      onClick={() => {
                        setTerbuka(false);
                        setSubTerbuka(false);
                      }}
                    >
                      {a.label}
                    </Link>
                  ) : (
                    // Anak menu ke section Beranda (mis. Kacamata)
                    <button
                      key={a.label}
                      type="button"
                      className="navbar__link navbar__sublink"
                      onClick={() => {
                        setSubTerbuka(false);
                        klikMenu(a.tujuan!);
                      }}
                    >
                      {a.label}
                    </button>
                  )
                )}
              </div>
            </div>
          ) : item.ke ? (
            // Menu ke halaman lain (mis. Koleksi = halaman rak)
            <Link
              key={item.label}
              to={item.ke}
              className="navbar__link"
              aria-current={lokasi.pathname === item.ke ? "page" : undefined}
              onClick={() => setTerbuka(false)}
            >
              {item.label}
            </Link>
          ) : (
            // Menu ke section di Beranda
            <button key={item.label} className="navbar__link" onClick={() => klikMenu(item.tujuan!)}>
              {item.label}
            </button>
          )
        )}
        {/* Favorit & akun: ikon di desktop, baris teks di menu HP */}
        <Link
          to="/favorit"
          className="navbar__link navbar__ikon"
          aria-current={lokasi.pathname === "/favorit" ? "page" : undefined}
          onClick={() => setTerbuka(false)}
          title="Favorit"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 20.3 4.6 13a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9A4.6 4.6 0 0 1 19.4 13L12 20.3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          </svg>
          <span className="navbar__label">Favorit</span>
          {favorit.length > 0 && <span className="navbar__titik" aria-label={`${favorit.length} favorit`}>{favorit.length}</span>}
        </Link>
        <Link
          to={pengguna ? "/pesanan-saya" : "/masuk"}
          className="navbar__link navbar__ikon"
          aria-current={["/pesanan-saya", "/masuk", "/daftar"].includes(lokasi.pathname) ? "page" : undefined}
          onClick={() => setTerbuka(false)}
          title={pengguna ? `Akun: ${pengguna.nama}` : "Masuk"}
        >
          {pengguna ? (
            <span className="navbar__inisial" aria-hidden="true">{pengguna.nama.trim().charAt(0).toUpperCase()}</span>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="8.5" r="3.8" stroke="currentColor" strokeWidth="1.7" />
              <path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          )}
          <span className="navbar__label">{pengguna ? "Pesanan saya" : "Masuk"}</span>
        </Link>
        <Link to="/keranjang" className="navbar__link navbar__keranjang" onClick={() => setTerbuka(false)}>
          Keranjang
          <span className="navbar__jumlah" aria-label={`${jumlahKeranjang} barang`}>
            {jumlahKeranjang}
          </span>
        </Link>
      </nav>

      {/* Tombol cari: selalu tampil (desktop & HP) */}
      <button
        type="button"
        className="navbar__cari"
        aria-label="Cari produk (tekan /)"
        title="Cari produk (/)"
        aria-expanded={cariTerbuka}
        onClick={() => {
          setTerbuka(false);
          setCariTerbuka((b) => !b);
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="7" stroke="currentColor" strokeWidth="1.8" />
          <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      {/* Tombol menu hanya tampil di layar kecil */}
      <button
        className="navbar__toggle"
        aria-expanded={terbuka}
        aria-controls="menu-utama"
        onClick={() => {
          setCariTerbuka(false);
          setTerbuka(!terbuka);
        }}
      >
        {terbuka ? "Tutup" : "Menu"}
      </button>


      {cariTerbuka && <Pencarian tutup={() => setCariTerbuka(false)} />}
    </header>
  );
}
