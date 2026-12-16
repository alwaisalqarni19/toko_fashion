import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { ProfilGoogle } from "../../context/AkunContext";
import "./JendelaGoogle.css";

/*
  Modal "Simulasi Google" (mode tiruan autentikasiApi). Meniru langkah "Pilih akun" milik Google.
  Tidak ada data yang dikirim ke Google atau ke server mana pun.
  Aksesibilitas: role="dialog" + aria-modal, fokus dikunci di dalam, Esc = tutup.
*/
type Props = { selesai: (profil: ProfilGoogle | null) => void };

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Akun contoh (domain .test tidak pernah ada di internet)
const CONTOH: ProfilGoogle[] = [
  { nama: "Dinda Pratama", email: "dinda.contoh@gmail.test" },
  { nama: "Raka Mahendra", email: "raka.contoh@gmail.test" },
];

export default function JendelaGoogle({ selesai }: Props) {
  const kotak = useRef<HTMLDivElement>(null);
  const idJudul = useId();
  const idKet = useId();
  const [lain, setLain] = useState(false);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [salah, setSalah] = useState("");

  // Fokus awal ke judul; kunci scroll halaman di belakang
  useEffect(() => {
    kotak.current?.querySelector<HTMLElement>("[data-fokus-awal]")?.focus();
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = lama;
    };
  }, []);

  // Esc = tutup; Tab berputar di dalam jendela
  function tekanTombol(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      selesai(null);
      return;
    }
    if (e.key !== "Tab" || !kotak.current) return;
    const bisa = [...kotak.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")];
    if (!bisa.length) return;
    const awal = bisa[0]!;
    const akhir = bisa[bisa.length - 1]!;
    const judul = kotak.current.querySelector("[data-fokus-awal]");
    if (e.shiftKey && (document.activeElement === awal || document.activeElement === judul)) {
      e.preventDefault();
      akhir.focus();
    } else if (!e.shiftKey && document.activeElement === akhir) {
      e.preventDefault();
      awal.focus();
    }
  }

  function kirimLain(e: FormEvent) {
    e.preventDefault();
    if (nama.trim().length < 2) return setSalah("Isi namanya dulu, minimal 2 huruf.");
    if (!POLA_EMAIL.test(email.trim())) return setSalah("Email belum benar, contoh: nama@email.com.");
    selesai({ nama: nama.trim(), email: email.trim() });
  }

  return (
    <div className="gj" onKeyDown={tekanTombol}>
      <div className="gj__latar" aria-hidden="true" onClick={() => selesai(null)} />
      <div className="gj__kotak" ref={kotak} role="dialog" aria-modal="true" aria-labelledby={idJudul} aria-describedby={idKet}>
        <div className="gj__kepala">
          <div>
            <p className="gj__label">Simulasi Google</p>
            <h2 id={idJudul} className="gj__judul" tabIndex={-1} data-fokus-awal>
              Pilih akun
            </h2>
          </div>
          <button type="button" className="gj__x" onClick={() => selesai(null)} aria-label="Tutup jendela Google">
            <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>

        <p className="gj__peringatan" id={idKet}>
          <strong>Mode simulasi, bukan Google sungguhan.</strong> Tidak ada data yang dikirim ke Google. Nanti diganti login Google asli setelah server siap.
        </p>

        <ul className="gj__daftar">
          {CONTOH.map((a) => (
            <li key={a.email}>
              <button type="button" className="gj__akun" onClick={() => selesai(a)}>
                <span className="gj__inisial" aria-hidden="true">{a.nama.charAt(0)}</span>
                <span>
                  <strong>{a.nama}</strong>
                  <small>{a.email}</small>
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="gj__akun" aria-expanded={lain} onClick={() => setLain((b) => !b)}>
              <span className="gj__inisial gj__inisial--plus" aria-hidden="true">+</span>
              <span><strong>Pakai akun lain</strong></span>
            </button>
          </li>
        </ul>

        {lain && (
          <form className="form gj__form" onSubmit={kirimLain} noValidate>
            <div className="form__baris">
              <label htmlFor="gj-nama">Nama</label>
              <input id="gj-nama" value={nama} onChange={(e) => { setNama(e.target.value); setSalah(""); }} autoComplete="off" />
            </div>
            <div className="form__baris">
              <label htmlFor="gj-email">Email</label>
              <input id="gj-email" type="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setSalah(""); }} autoComplete="off" aria-describedby="gj-salah" />
            </div>
            <p className="form__salah" id="gj-salah" role="alert">{salah}</p>
            <button type="submit" className="tombol-pink">Lanjut</button>
          </form>
        )}
      </div>
    </div>
  );
}
