import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAkun } from "../context/AkunContext";
import { NAMA_TOKO } from "../data/toko";
import Logo, { urlLogo } from "../components/Logo";
import { ambilNotifikasi } from "../layanan/adminApi";
import { useJudul } from "../hooks/useJudul";
import "./admin.css";

/*
  LayoutAdmin — kerangka semua halaman /admin.
  - Penjaga rute: belum masuk -> /masuk?ke=/admin; masuk tapi bukan admin -> halaman 403.
  - Sidebar ikon ramping (kapsul melayang). Nama menu muncul sebagai tooltip, atau sidebar dilebarkan
    dengan tombol buka. Di HP sidebar menjadi laci yang dibuka tombol MENU.
  - Bilah atas: cari (Ctrl + K), Lihat toko, segarkan, lonceng, terang/gelap, profil admin.
  - Tema terang (bawaan) / gelap disimpan di localStorage "admin-tema".
*/

export type Tema = "terang" | "gelap";
// Dibaca halaman lewat useOutletContext (mis. halaman Pengaturan mengganti tema)
export type KonteksAdmin = { muatUlang: number; tema: Tema; setTema: (t: Tema) => void };
const KUNCI_TEMA = "admin-tema";
const KUNCI_LEBAR = "admin-sidebar-lebar";

function bacaPilihan<T extends string>(kunci: string, cadangan: T): T {
  try {
    return (localStorage.getItem(kunci) as T) || cadangan;
  } catch {
    return cadangan;
  }
}
function simpanPilihan(kunci: string, nilai: string) {
  try {
    localStorage.setItem(kunci, nilai);
  } catch {
    // diabaikan
  }
}

// ---------- Ikon (garis 1.7, mengikuti currentColor) ----------
const Ikon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const IKON = {
  dasbor: <Ikon><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></Ikon>,
  produk: <Ikon><path d="M12 7.5V6a2 2 0 1 0-2-2" /><path d="M12 7.5 3.5 13.3a1 1 0 0 0 .6 1.8h15.8a1 1 0 0 0 .6-1.8L12 7.5Z" /><path d="M5 19h14" /></Ikon>,
  pesanan: <Ikon><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></Ikon>,
  pelanggan: <Ikon><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6" /><path d="M15.5 5.5a3 3 0 0 1 0 6M17.5 14.6c1.5.6 2.6 2 3 4.4" /></Ikon>,
  pesan: <Ikon><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4.5 7 7.5 6 7.5-6" /></Ikon>,
  ulasan: <Ikon><path d="M12 3.8l2.4 5 5.5.7-4 3.8 1 5.4L12 16l-4.9 2.7 1-5.4-4-3.8 5.5-.7z" /></Ikon>,
  look: <Ikon><circle cx="12" cy="6" r="2.5" /><path d="M8 21v-6l-2-1 2-5h8l2 5-2 1v6" /></Ikon>,
  pengaturan: <Ikon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></Ikon>,
  keluar: <Ikon><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 16l-4-4 4-4M6 12h10" /></Ikon>,
  cari: <Ikon><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></Ikon>,
  segarkan: <Ikon><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 5v6h-6" /></Ikon>,
  lonceng: <Ikon><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></Ikon>,
  bulan: <Ikon><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" /></Ikon>,
  matahari: <Ikon><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></Ikon>,
  toko: <Ikon><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5" /></Ikon>,
  lebar: <Ikon><path d="m10 7 5 5-5 5" /></Ikon>,
};

const MENU = [
  { ke: "/admin", label: "Dasbor", ikon: IKON.dasbor, akhir: true },
  { ke: "/admin/produk", label: "Produk", ikon: IKON.produk },
  { ke: "/admin/pesanan", label: "Pesanan", ikon: IKON.pesanan },
  { ke: "/admin/pelanggan", label: "Pelanggan", ikon: IKON.pelanggan },
  { ke: "/admin/pesan", label: "Pesan kontak", ikon: IKON.pesan },
  { ke: "/admin/ulasan", label: "Ulasan", ikon: IKON.ulasan },
  { ke: "/admin/look", label: "Look", ikon: IKON.look },
];

// Halaman 403 untuk akun yang masuk tapi bukan admin
function TidakPunyaAkses({ nama }: { nama: string }) {
  useJudul("Tidak punya akses");
  return (
    <div className="admin admin-403" data-tema="terang">
      <div className="admin-kartu admin-403__kartu">
        <p className="admin-403__kode">403</p>
        <h1>Kamu tidak punya akses ke halaman ini</h1>
        <p>
          Kamu masuk sebagai <strong>{nama}</strong>. Panel admin hanya untuk akun dengan peran admin.
        </p>
        <div className="admin-403__aksi">
          <Link to="/" className="admin-tombol admin-tombol--aksen">Kembali ke toko</Link>
          <Link to="/pesanan-saya" className="admin-tombol">Pesanan saya</Link>
        </div>
      </div>
    </div>
  );
}

export default function LayoutAdmin() {
  const { pengguna, keluar } = useAkun();
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const [tema, setTema] = useState<Tema>(() => bacaPilihan<Tema>(KUNCI_TEMA, "terang"));
  const [lebar, setLebar] = useState(() => bacaPilihan<string>(KUNCI_LEBAR, "0") === "1");
  const [laciHp, setLaciHp] = useState(false);
  const [muatUlang, setMuatUlang] = useState(0);
  const [pesananBaru, setPesananBaru] = useState(0);
  const [pesanBaru, setPesanBaru] = useState(0); // pesan kontak belum dibaca
  const [kueri, setKueri] = useState("");
  const cariRef = useRef<HTMLInputElement>(null);

  useEffect(() => simpanPilihan(KUNCI_TEMA, tema), [tema]);
  useEffect(() => simpanPilihan(KUNCI_LEBAR, lebar ? "1" : "0"), [lebar]);
  useEffect(() => setLaciHp(false), [lokasi.pathname]); // pindah halaman = laci HP ditutup

  // Lonceng & angka di sidebar: pesanan belum diproses + pesan kontak belum dibaca.
  // Dimuat ulang saat pindah halaman, tombol segarkan, atau event dari halaman Pesan kontak.
  useEffect(() => {
    if (pengguna?.role !== "admin") return;
    const muat = () =>
      ambilNotifikasi().then((n) => {
        setPesananBaru(n.pesananBaru);
        setPesanBaru(n.pesanBelumDibaca);
      });
    muat();
    window.addEventListener("admin-segarkan-notifikasi", muat);
    return () => window.removeEventListener("admin-segarkan-notifikasi", muat);
  }, [pengguna, muatUlang, lokasi.pathname]);

  // Ctrl + K (atau ⌘ + K) memfokuskan kolom cari
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        cariRef.current?.focus();
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  // ---------- Penjaga rute ----------
  if (!pengguna) return <Navigate to={`/masuk?ke=${encodeURIComponent(lokasi.pathname)}`} replace />;
  if (pengguna.role !== "admin") return <TidakPunyaAkses nama={pengguna.nama} />;

  function keluarAdmin() {
    keluar();
    navigasi("/masuk?ke=/admin", { replace: true });
  }

  const tooltip = (label: string) => (lebar ? undefined : label);

  return (
    <div className={"admin" + (lebar ? " is-lebar" : "")} data-tema={tema}>
      {/* Latar gelap di HP saat laci terbuka */}
      {laciHp && <button type="button" className="admin__tirai" aria-label="Tutup menu" onClick={() => setLaciHp(false)} />}

      {/* ---------- Sidebar ---------- */}
      <aside className={"admin-sidebar" + (laciHp ? " is-terbuka" : "")} aria-label="Menu admin">
        <Link to="/admin" className="admin-sidebar__logo" aria-label={`${NAMA_TOKO} admin`}>
          {/* Monogram versi sand: sidebar selalu berlatar Mocha (terang) / Mocha tua (gelap) */}
          <Logo jenis="ikon" warna="sand" className="admin-sidebar__ikon" hiasan />
          <span className="admin-sidebar__nama">{NAMA_TOKO}</span>
        </Link>

        <button type="button" className="admin-sidebar__lebar" onClick={() => setLebar((b) => !b)} aria-pressed={lebar} aria-label={lebar ? "Ciutkan menu" : "Lebarkan menu"} data-tip={lebar ? undefined : "Lebarkan menu"}>
          {IKON.lebar}
        </button>

        <nav className="admin-sidebar__menu">
          {MENU.map((m) => (
            <NavLink
              key={m.ke}
              to={m.ke}
              end={m.akhir}
              className="admin-sidebar__item"
              data-tip={tooltip(m.label)}
              aria-label={m.ke === "/admin/pesan" && pesanBaru ? `${m.label}, ${pesanBaru} belum dibaca` : m.label}
            >
              {m.ikon}
              <span>{m.label}</span>
              {m.ke === "/admin/pesan" && pesanBaru > 0 && <b className="admin-sidebar__angka" aria-hidden="true">{pesanBaru}</b>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar__dasar">
          <NavLink to="/admin/pengaturan" className="admin-sidebar__item" data-tip={tooltip("Pengaturan")} aria-label="Pengaturan">
            {IKON.pengaturan}
            <span>Pengaturan</span>
          </NavLink>
          <button type="button" className="admin-sidebar__item" onClick={keluarAdmin} data-tip={tooltip("Keluar")} aria-label="Keluar">
            {IKON.keluar}
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* ---------- Isi ---------- */}
      <div className="admin__isi">
        <header className="admin-atas">
          <button type="button" className="admin-atas__menu" onClick={() => setLaciHp(true)} aria-expanded={laciHp}>
            Menu
          </button>

          {/* Kop: logo horizontal mengikuti tema admin (mocha di terang, sand di gelap).
              Di HP sempit (<560px) cukup monogram supaya tombol di kanan tetap satu baris. */}
          <Link to="/admin" className="admin-atas__logo" aria-label={`${NAMA_TOKO}, ke Dasbor admin`}>
            <picture>
              <source media="(max-width: 559px)" srcSet={urlLogo("ikon", tema === "gelap" ? "sand" : "mocha")} />
              <Logo jenis="horizontal" warna={tema === "gelap" ? "sand" : "mocha"} hiasan />
            </picture>
          </Link>

          <form
            className="admin-atas__cari"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (kueri.trim()) navigasi(`/admin/produk?q=${encodeURIComponent(kueri.trim())}`);
            }}
          >
            {IKON.cari}
            <input ref={cariRef} type="search" value={kueri} onChange={(e) => setKueri(e.target.value)} placeholder="Cari produk atau pesanan…" aria-label="Cari di admin" />
            <kbd>Ctrl + K</kbd>
          </form>

          <div className="admin-atas__kanan">
            <Link to="/" className="admin-tombol admin-atas__toko">
              {IKON.toko}
              <span>Lihat toko</span>
            </Link>
            <button type="button" className="admin-ikon" onClick={() => setMuatUlang((n) => n + 1)} aria-label="Segarkan data" title="Segarkan data">
              {IKON.segarkan}
            </button>
            {/* Lonceng: ke pesanan belum diproses; kalau tidak ada, ke pesan belum dibaca */}
            <Link
              to={pesananBaru || !pesanBaru ? "/admin/pesanan?status=diproses" : "/admin/pesan?f=belum"}
              className="admin-ikon"
              aria-label={pesananBaru || pesanBaru ? `${pesananBaru} pesanan belum diproses, ${pesanBaru} pesan belum dibaca` : "Tidak ada yang baru"}
              title={`${pesananBaru} pesanan belum diproses · ${pesanBaru} pesan belum dibaca`}
            >
              {IKON.lonceng}
              {(pesananBaru > 0 || pesanBaru > 0) && <span className="admin-ikon__titik" aria-hidden="true" />}
            </Link>
            <button
              type="button"
              className="admin-ikon"
              onClick={() => setTema((t) => (t === "terang" ? "gelap" : "terang"))}
              aria-label={tema === "terang" ? "Ganti ke tema gelap" : "Ganti ke tema terang"}
              title={tema === "terang" ? "Tema gelap" : "Tema terang"}
            >
              {tema === "terang" ? IKON.bulan : IKON.matahari}
            </button>
            <div className="admin-profil">
              <span className="admin-profil__foto" aria-hidden="true">{pengguna.nama.trim().charAt(0).toUpperCase()}</span>
              <span className="admin-profil__teks">
                <strong>{pengguna.nama}</strong>
                <small>Admin · {pengguna.email}</small>
              </span>
            </div>
          </div>
        </header>

        <main className="admin__halaman">
          {/* key=muatUlang: tombol segarkan memuat ulang halaman yang sedang dibuka */}
          <Outlet key={muatUlang} context={{ muatUlang, tema, setTema } satisfies KonteksAdmin} />
        </main>
      </div>
    </div>
  );
}
