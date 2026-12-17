import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAkun } from "../context/AkunContext";
import { useJudul } from "../hooks/useJudul";
import { Kerangka, IsianSandi, POLA_EMAIL, tujuanAman } from "./Akun";
import KotakOtp from "../komponen/otp/KotakOtp";
import {
  kirimOtp, verifikasiOtp, aturUlangSandi,
  PANJANG_OTP, BERLAKU_OTP_MENIT, JEDA_KIRIM_ULANG_DETIK, type KotakSimulasi,
} from "../layanan/autentikasiApi";
import "./LupaSandi.css";

/*
  Halaman Lupa kata sandi (/lupa-sandi) — 3 langkah:
    1. Isi email  ->  2. Isi kode OTP 6 digit (bisa kirim ulang)  ->  3. Buat kata sandi baru.
  Semua lewat layanan/autentikasiApi.ts (mode tiruan: kode muncul di "kotak simulasi", bukan email sungguhan).
*/

type Langkah = "email" | "otp" | "sandi" | "selesai";
const NAMA_LANGKAH = ["Email", "Kode", "Sandi baru"];
const kosong = () => Array<string>(PANJANG_OTP).fill("");

// "dinda@gmail.com" -> "d•••@gmail.com" (di layar tidak perlu menampilkan email utuh)
function samarkan(email: string) {
  const [lokal = "", domain = ""] = email.trim().split("@");
  return `${lokal.charAt(0)}•••@${domain}`;
}

// Hitung mundur berdasarkan jam (bukan jumlah ketukan), jadi tetap tepat walau tab sempat di latar belakang
function useHitungMundur() {
  const [akhir, setAkhir] = useState(0);
  const [sisa, setSisa] = useState(0);
  useEffect(() => {
    if (!akhir) return;
    const hitung = () => setSisa(Math.max(0, Math.ceil((akhir - Date.now()) / 1000)));
    hitung();
    const t = setInterval(hitung, 500);
    return () => clearInterval(t);
  }, [akhir]);
  return {
    sisa,
    mulai: (detik: number) => {
      setSisa(detik);
      setAkhir(Date.now() + detik * 1000);
    },
  };
}

export default function LupaSandi() {
  useJudul("Lupa kata sandi");
  const { pengguna } = useAkun();
  const [sp] = useSearchParams();
  const ke = tujuanAman(sp.get("ke"));

  const [langkah, setLangkah] = useState<Langkah>("email");
  const [email, setEmail] = useState("");
  const [salahEmail, setSalahEmail] = useState("");
  const [proses, setProses] = useState(false);

  const [kotak, setKotak] = useState<KotakSimulasi | undefined>();
  const [digit, setDigit] = useState<string[]>(kosong);
  const [salahOtp, setSalahOtp] = useState("");
  const [info, setInfo] = useState("");
  const [fokusOtp, setFokusOtp] = useState(0); // naik 1 = minta fokus ke kotak OTP pertama
  const jeda = useHitungMundur();

  const [token, setToken] = useState("");
  const [sandi, setSandi] = useState("");
  const [ulang, setUlang] = useState("");
  const [salahSandi, setSalahSandi] = useState<{ sandi?: string; ulang?: string; umum?: string }>({});

  const judulRef = useRef<HTMLHeadingElement>(null);
  const pertama = useRef(true);

  // Pindah langkah: fokus ke kotak OTP pertama, atau ke judul langkah (supaya pembaca layar ikut pindah)
  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      return;
    }
    if (langkah === "otp") document.getElementById("otp-0")?.focus();
    else judulRef.current?.focus();
  }, [langkah]);
  useEffect(() => {
    if (fokusOtp) document.getElementById("otp-0")?.focus();
  }, [fokusOtp]);

  if (pengguna) return <Navigate to={ke} replace />;

  // ---------- Langkah 1: email ----------
  async function kirimEmail(e: FormEvent) {
    e.preventDefault();
    if (!POLA_EMAIL.test(email.trim())) return setSalahEmail("Email belum benar, contoh: nama@email.com.");
    setSalahEmail("");
    setProses(true);
    const h = await kirimOtp(email);
    setProses(false);
    if (!h.ok) return setSalahEmail(h.pesan);
    setKotak(h.kotakSimulasi);
    setDigit(kosong());
    setSalahOtp("");
    setInfo("");
    jeda.mulai(JEDA_KIRIM_ULANG_DETIK);
    setLangkah("otp");
  }

  // ---------- Langkah 2: kode OTP ----------
  async function verifikasi(kode = digit.join("")) {
    if (proses) return;
    if (kode.length < PANJANG_OTP) return setSalahOtp(`Isi ${PANJANG_OTP} digit kodenya dulu, ya.`);
    setProses(true);
    setSalahOtp("");
    setInfo("");
    const h = await verifikasiOtp(email, kode);
    setProses(false);
    if (h.ok) {
      setToken(h.tokenReset);
      return setLangkah("sandi");
    }
    setSalahOtp(h.pesan);
    setDigit(kosong());
    setFokusOtp((n) => n + 1);
  }

  async function kirimUlang() {
    setProses(true);
    setSalahOtp("");
    setInfo("");
    const h = await kirimOtp(email);
    setProses(false);
    if (!h.ok) {
      setSalahOtp(h.pesan);
      if (h.sisaDetik) jeda.mulai(h.sisaDetik);
      return;
    }
    setKotak(h.kotakSimulasi);
    setDigit(kosong());
    jeda.mulai(JEDA_KIRIM_ULANG_DETIK);
    setInfo("Kode baru sudah dikirim. Kode yang lama tidak berlaku lagi.");
    setFokusOtp((n) => n + 1);
  }

  // ---------- Langkah 3: kata sandi baru (aturan sama dengan halaman Daftar) ----------
  async function simpanSandi(e: FormEvent) {
    e.preventDefault();
    const s: typeof salahSandi = {};
    if (sandi.length < 8) s.sandi = "Kata sandi minimal 8 karakter.";
    else if (!/[a-zA-Z]/.test(sandi) || !/\d/.test(sandi)) s.sandi = "Pakai campuran huruf dan angka.";
    if (ulang !== sandi) s.ulang = "Kata sandinya belum sama.";
    setSalahSandi(s);
    if (Object.keys(s).length) return;
    setProses(true);
    const pesan = await aturUlangSandi(email, token, sandi);
    setProses(false);
    if (pesan) return setSalahSandi({ umum: pesan });
    setSandi("");
    setUlang("");
    setToken("");
    setLangkah("selesai");
  }

  const nomorLangkah = { email: 0, otp: 1, sandi: 2, selesai: 3 }[langkah];

  return (
    <Kerangka
      judul="Lupa sandi"
      script="tenang, bisa diatur ulang"
      bawah={<>Ingat kata sandinya? <Link to={`/masuk?ke=${encodeURIComponent(ke)}`}>Masuk</Link></>}
    >
      <ol className="lupa__langkah" aria-label="Tahapan atur ulang kata sandi">
        {NAMA_LANGKAH.map((nama, i) => (
          <li key={nama} className={i < nomorLangkah ? "is-selesai" : i === nomorLangkah ? "is-aktif" : ""} aria-current={i === nomorLangkah ? "step" : undefined}>
            <span aria-hidden="true">{i < nomorLangkah ? "✓" : i + 1}</span>
            {nama}
          </li>
        ))}
      </ol>

      {langkah === "email" && (
        <form className="form" onSubmit={kirimEmail} noValidate>
          <h2 className="lupa__judul" ref={judulRef} tabIndex={-1}>Masukkan emailmu</h2>
          <p className="lupa__teks">Kami kirim kode {PANJANG_OTP} digit ke email akunmu untuk mengatur ulang kata sandi.</p>
          <div className="form__baris">
            <label htmlFor="l-email">Email</label>
            <input id="l-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus aria-invalid={!!salahEmail} aria-describedby="l-email-salah" />
            <p className="form__salah" id="l-email-salah" role="alert">{salahEmail}</p>
          </div>
          <button type="submit" className="tombol-pink" disabled={proses || !email.trim()}>{proses ? "Mengirim…" : "Kirim kode"}</button>
        </form>
      )}

      {langkah === "otp" && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); void verifikasi(); }} noValidate>
          <h2 className="lupa__judul" ref={judulRef} tabIndex={-1}>Masukkan kodenya</h2>
          <p className="lupa__teks" id="otp-petunjuk">
            Kode {PANJANG_OTP} digit dikirim ke <strong>{samarkan(email)}</strong>. Berlaku {BERLAKU_OTP_MENIT} menit.
          </p>

          {/* Pengganti kotak masuk email (hanya ada di mode simulasi) */}
          {kotak && (
            <aside className="lupa__simulasi" aria-label="Kotak masuk simulasi">
              <p className="lupa__simulasi-label">Simulasi email</p>
              {kotak.kode && (
                <div className="lupa__simulasi-kode">
                  <span>Kode kamu: <strong>{kotak.kode}</strong></span>
                  <button type="button" className="tombol-garis" onClick={() => { setDigit(kotak.kode!.split("")); setSalahOtp(""); }} disabled={proses}>Isi otomatis</button>
                </div>
              )}
              <p className="lupa__simulasi-ket">{kotak.keterangan}</p>
            </aside>
          )}

          <KotakOtp
            nilai={digit}
            ubah={(baru) => { setDigit(baru); setSalahOtp(""); }}
            idDasar="otp"
            salah={!!salahOtp}
            nonaktif={proses}
            labelGrup={`Kode OTP ${PANJANG_OTP} digit`}
            idPetunjuk="otp-petunjuk"
            saatPenuh={(kode) => void verifikasi(kode)}
          />

          <p className="form__salah lupa__pesan" role="alert">{salahOtp}</p>
          <p className="lupa__info" role="status">{info}</p>

          <button type="submit" className="tombol-pink" disabled={proses || digit.some((d) => !d)}>{proses ? "Memeriksa…" : "Verifikasi"}</button>

          <p className="lupa__ulang">
            Belum dapat kode?{" "}
            <button type="button" className="lupa__tautan" onClick={kirimUlang} disabled={proses || jeda.sisa > 0}>
              {jeda.sisa > 0 ? `Kirim ulang dalam ${jeda.sisa} dtk` : "Kirim ulang kode"}
            </button>
          </p>
          <p className="lupa__ulang">
            Salah email?{" "}
            <button type="button" className="lupa__tautan" onClick={() => { setSalahOtp(""); setInfo(""); setLangkah("email"); }}>Ganti email</button>
          </p>
        </form>
      )}

      {langkah === "sandi" && (
        <form className="form" onSubmit={simpanSandi} noValidate>
          <h2 className="lupa__judul" ref={judulRef} tabIndex={-1}>Buat kata sandi baru</h2>
          <p className="lupa__teks">Kodenya cocok. Sekarang pilih kata sandi baru untuk <strong>{samarkan(email)}</strong>.</p>
          {salahSandi.umum && <p className="akun__galat" role="alert">{salahSandi.umum}</p>}
          <IsianSandi id="l-sandi" label="Kata sandi baru" nilai={sandi} ubah={setSandi} salah={salahSandi.sandi} autoComplete="new-password" petunjuk="Minimal 8 karakter, campuran huruf dan angka." />
          <IsianSandi id="l-ulang" label="Ulangi kata sandi baru" nilai={ulang} ubah={setUlang} salah={salahSandi.ulang} autoComplete="new-password" />
          <button type="submit" className="tombol-pink" disabled={proses || !sandi || !ulang}>{proses ? "Menyimpan…" : "Simpan kata sandi"}</button>
        </form>
      )}

      {langkah === "selesai" && (
        <div className="lupa__selesai">
          <h2 className="lupa__judul" ref={judulRef} tabIndex={-1}>Kata sandi sudah diganti</h2>
          <p className="lupa__teks">Sekarang kamu bisa masuk pakai kata sandi yang baru.</p>
          <Link to={`/masuk?ke=${encodeURIComponent(ke)}`} className="tombol-pink">Masuk sekarang</Link>
        </div>
      )}
    </Kerangka>
  );
}
