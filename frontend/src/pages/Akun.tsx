import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAkun } from "../context/AkunContext";
import { GOOGLE_CLIENT_ID } from "../layanan/autentikasiApi";
import { useJudul } from "../hooks/useJudul";
import Logo from "../components/Logo";
import "./Halaman.css";
import "./Akun.css";

/*
  Halaman Masuk (/masuk) dan Daftar (/daftar) — akun tiruan (lihat context/AkunContext.tsx).
  Setelah berhasil, kembali ke halaman asal (?ke=/pesanan-saya) atau ke Pesanan Saya.
*/

export const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Kotak "Akun admin demo": HANYA saat npm run dev. Di hasil build nilainya null dan berkasnya tidak ikut.

// Tujuan setelah masuk: hanya alamat di dalam situs ini
export function tujuanAman(ke: string | null) {
  return ke && ke.startsWith("/") && !ke.startsWith("//") ? ke : "/pesanan-saya";
}

// Kerangka bersama: judul, kartu form, catatan simulasi
export function Kerangka({ judul, script, children, bawah }: { judul: string; script: string; children: ReactNode; bawah: ReactNode }) {
  return (
    <main className="halaman">
      <div className="halaman__isi akun">
        <Logo jenis="utama" warna="mocha" className="halaman__logo" />
        <h1 className="halaman__judul">{judul}</h1>
        <p className="halaman__script">{script}</p>
        <div className="kartu akun__kartu">{children}</div>
        <p className="akun__bawah">{bawah}</p>
        <p className="akun__catatan">
          Kata sandimu disimpan di server dalam bentuk hash (bcrypt), bukan teks asli.
        </p>
      </div>
    </main>
  );
}

// Isian kata sandi dengan tombol Lihat/Sembunyikan
export function IsianSandi(props: { id: string; label: string; nilai: string; ubah: (v: string) => void; salah?: string; autoComplete: string; petunjuk?: string }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="form__baris">
      <label htmlFor={props.id}>{props.label}</label>
      <div className="akun__sandi">
        <input
          id={props.id}
          type={lihat ? "text" : "password"}
          value={props.nilai}
          onChange={(e) => props.ubah(e.target.value)}
          autoComplete={props.autoComplete}
          aria-invalid={!!props.salah}
          aria-describedby={`${props.id}-info`}
        />
        <button type="button" onClick={() => setLihat((b) => !b)} aria-pressed={lihat}>
          {lihat ? "Sembunyikan" : "Lihat"}
        </button>
      </div>
      <p className={props.salah ? "form__salah" : "akun__petunjuk"} id={`${props.id}-info`}>
        {props.salah || props.petunjuk}
      </p>
    </div>
  );
}

// Tipe ringan untuk Google Identity Services (dimuat dari script di index.html)
type GoogleGsi = {
  accounts?: {
    id?: {
      initialize: (config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme?: "outline" | "filled_blue" | "filled_black";
          size?: "large" | "medium" | "small";
          text?: "signin_with" | "signup_with" | "continue_with";
          shape?: "rectangular" | "pill" | "circle" | "square";
          width?: number;
          locale?: string;
        }
      ) => void;
    };
  };
};

// Pemisah "atau" + tombol resmi Masuk/Daftar dengan Google (Google Identity Services)
function TombolGoogle(props: {
  mode: "signin_with" | "signup_with";
  nonaktif: boolean;
  mulai: () => void;
  gagal: (pesan: string | null) => void;
  berhasil: () => void;
}) {
  const { masukGoogle } = useAkun();
  const wadahRef = useRef<HTMLDivElement>(null);
  const [siap, setSiap] = useState(false);

  const aksiRef = useRef({ ...props, masukGoogle });
  aksiRef.current = { ...props, masukGoogle };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let batal = false;

    function pasangTombol() {
      const gsi = (window as unknown as { google?: GoogleGsi }).google?.accounts?.id;
      const wadah = wadahRef.current;
      if (!gsi || !wadah || batal) return false;

      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (res) => {
          if (!res.credential) {
            aksiRef.current.gagal("Token Google tidak diterima.");
            return;
          }
          aksiRef.current.mulai();
          const pesan = await aksiRef.current.masukGoogle(res.credential);
          if (pesan) {
            aksiRef.current.gagal(pesan);
            return;
          }
          aksiRef.current.berhasil();
        },
      });

      wadah.innerHTML = "";
      const lebar = Math.min(380, Math.max(240, Math.floor(wadah.clientWidth || 320)));
      gsi.renderButton(wadah, {
        theme: "outline",
        size: "large",
        text: props.mode,
        shape: "pill",
        width: lebar,
        locale: "id",
      });
      setSiap(true);
      return true;
    }

    if (pasangTombol()) return;
    const interval = window.setInterval(() => {
      if (pasangTombol()) window.clearInterval(interval);
    }, 200);
    const batas = window.setTimeout(() => window.clearInterval(interval), 8000);

    return () => {
      batal = true;
      window.clearInterval(interval);
      window.clearTimeout(batas);
    };
  }, [props.mode]);

  return (
    <>
      <p className="akun__atau"><span>atau</span></p>
      {!GOOGLE_CLIENT_ID ? (
        <p className="akun__petunjuk" style={{ textAlign: "center" }}>
          VITE_GOOGLE_CLIENT_ID belum diisi di file .env Frontend.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: props.nonaktif ? 0.5 : 1,
            pointerEvents: props.nonaktif ? "none" : "auto",
            minHeight: 44,
          }}
        >
          <div ref={wadahRef} style={{ width: "100%", display: "flex", justifyContent: "center" }} />
          {!siap && <p className="akun__petunjuk">Memuat tombol Google…</p>}
        </div>
      )}
    </>
  );
}

// ---------- Masuk ----------
export function Masuk() {
  useJudul("Masuk");
  const { pengguna, masuk } = useAkun();
  const [sp] = useSearchParams();
  const navigasi = useNavigate();
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [salah, setSalah] = useState<{ email?: string; sandi?: string; umum?: string }>({});
  const [proses, setProses] = useState(false);
  const ke = tujuanAman(sp.get("ke"));

  if (pengguna && !proses) return <Navigate to={ke} replace />;

  async function kirim(e: FormEvent) {
    e.preventDefault();
    const s: typeof salah = {};
    if (!POLA_EMAIL.test(email.trim())) s.email = "Email belum benar, contoh: nama@email.com.";
    if (!sandi) s.sandi = "Isi kata sandimu.";
    setSalah(s);
    if (Object.keys(s).length) return;
    setProses(true);
    const pesan = await masuk(email, sandi);
    if (pesan) {
      setProses(false);
      setSalah({ umum: pesan });
      return;
    }
    navigasi(ke, { replace: true });
  }

  return (
    <Kerangka
      judul="Masuk"
      script="selamat datang lagi"
      bawah={<>Belum punya akun? <Link to={`/daftar?ke=${encodeURIComponent(ke)}`}>Daftar dulu</Link></>}
    >
      <form className="form" onSubmit={kirim} noValidate>
        {salah.umum && <p className="akun__galat" role="alert">{salah.umum}</p>}
        <div className="form__baris">
          <label htmlFor="m-email">Email</label>
          <input id="m-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!salah.email} aria-describedby="m-email-salah" />
          {salah.email && <p className="form__salah" id="m-email-salah">{salah.email}</p>}
        </div>
        <IsianSandi id="m-sandi" label="Kata sandi" nilai={sandi} ubah={setSandi} salah={salah.sandi} autoComplete="current-password" />
        <p className="akun__lupa"><Link to={`/lupa-sandi?ke=${encodeURIComponent(ke)}`}>Lupa kata sandi?</Link></p>
        <button type="submit" className="tombol-pink" disabled={proses || !email.trim() || !sandi}>{proses ? "Memeriksa…" : "Masuk"}</button>
      </form>
      <TombolGoogle
        mode="signin_with"
        nonaktif={proses}
        mulai={() => { setProses(true); setSalah({}); }}
        gagal={(pesan) => { setProses(false); if (pesan) setSalah({ umum: pesan }); }}
        berhasil={() => navigasi(ke, { replace: true })}
      />
    </Kerangka>
  );
}

// ---------- Daftar ----------
export function Daftar() {
  useJudul("Daftar");
  const { pengguna, daftar } = useAkun();
  const [sp] = useSearchParams();
  const navigasi = useNavigate();
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [ulang, setUlang] = useState("");
  const [salah, setSalah] = useState<{ nama?: string; email?: string; sandi?: string; ulang?: string; umum?: string }>({});
  const [proses, setProses] = useState(false);
  const ke = tujuanAman(sp.get("ke"));

  if (pengguna && !proses) return <Navigate to={ke} replace />;

  async function kirim(e: FormEvent) {
    e.preventDefault();
    const s: typeof salah = {};
    if (nama.trim().length < 2) s.nama = "Isi namamu, minimal 2 huruf.";
    if (!POLA_EMAIL.test(email.trim())) s.email = "Email belum benar, contoh: nama@email.com.";
    if (sandi.length < 8) s.sandi = "Kata sandi minimal 8 karakter.";
    else if (!/[a-zA-Z]/.test(sandi) || !/\d/.test(sandi)) s.sandi = "Pakai campuran huruf dan angka.";
    if (ulang !== sandi) s.ulang = "Kata sandinya belum sama.";
    setSalah(s);
    if (Object.keys(s).length) return;
    setProses(true);
    const pesan = await daftar({ nama, email, sandi });
    if (pesan) {
      setProses(false);
      setSalah({ email: pesan });
      return;
    }
    navigasi(ke, { replace: true });
  }

  return (
    <Kerangka
      judul="Daftar"
      script="biar pesananmu tercatat"
      bawah={<>Sudah punya akun? <Link to={`/masuk?ke=${encodeURIComponent(ke)}`}>Masuk</Link></>}
    >
      <form className="form" onSubmit={kirim} noValidate>
        {salah.umum && <p className="akun__galat" role="alert">{salah.umum}</p>}
        <div className="form__baris">
          <label htmlFor="d-nama">Nama</label>
          <input id="d-nama" value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" aria-invalid={!!salah.nama} aria-describedby="d-nama-salah" />
          {salah.nama && <p className="form__salah" id="d-nama-salah">{salah.nama}</p>}
        </div>
        <div className="form__baris">
          <label htmlFor="d-email">Email</label>
          <input id="d-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!salah.email} aria-describedby="d-email-salah" />
          {salah.email && <p className="form__salah" id="d-email-salah">{salah.email}</p>}
        </div>
        <IsianSandi id="d-sandi" label="Kata sandi" nilai={sandi} ubah={setSandi} salah={salah.sandi} autoComplete="new-password" petunjuk="Minimal 8 karakter, campuran huruf dan angka." />
        <IsianSandi id="d-ulang" label="Ulangi kata sandi" nilai={ulang} ubah={setUlang} salah={salah.ulang} autoComplete="new-password" />
        <button type="submit" className="tombol-pink" disabled={proses || !nama.trim() || !email.trim() || !sandi || !ulang}>{proses ? "Membuat akun…" : "Buat akun"}</button>
      </form>
      <TombolGoogle
        mode="signup_with"
        nonaktif={proses}
        mulai={() => { setProses(true); setSalah({}); }}
        gagal={(pesan) => { setProses(false); if (pesan) setSalah({ umum: pesan }); }}
        berhasil={() => navigasi(ke, { replace: true })}
      />
    </Kerangka>
  );
}
