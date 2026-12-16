import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { tanyaAsisten, type PesanBot } from "../../layanan/chatbotApi";
import "./Chatbot.css";

/*
  Asisten AISANCE — tombol melayang di pojok kanan bawah halaman toko.
  Jawaban dari Gemini lewat Backend (layanan/chatbotApi.ts). Riwayat hanya di memori (hilang saat halaman ditutup).
*/
const SAPAAN: PesanBot = { dari: "bot", teks: "Halo! Aku asisten AISANCE. Mau dicarikan outfit, bingung pilih ukuran, atau tanya produk? Tanya aja." };
const USUL = ["Rekomendasi outfit santai", "Sepatu yang cocok untuk kuliah", "Gimana cara pilih ukuran?"];

export default function Chatbot() {
  // Di Beranda tombol "Belanja look ini" ada di pojok kanan bawah, jadi gelembung dinaikkan supaya tidak menumpuk
  const { pathname } = useLocation();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<PesanBot[]>([SAPAAN]);
  const [isi, setIsi] = useState("");
  const [menjawab, setMenjawab] = useState(false);
  const [galat, setGalat] = useState("");
  const dasar = useRef<HTMLDivElement>(null);
  const kotak = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dasar.current?.scrollIntoView({ block: "end" });
  }, [pesan, menjawab, buka]);
  useEffect(() => {
    if (buka) kotak.current?.focus();
  }, [buka]);
  useEffect(() => {
    if (!buka) return;
    const tutupEsc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    window.addEventListener("keydown", tutupEsc);
    return () => window.removeEventListener("keydown", tutupEsc);
  }, [buka]);

  async function kirim(teks: string) {
    const t = teks.trim();
    if (!t || menjawab) return;
    setGalat("");
    const riwayat = pesan.filter((p) => p !== SAPAAN);
    setPesan((p) => [...p, { dari: "user", teks: t }]);
    setIsi("");
    setMenjawab(true);
    try {
      const jawab = await tanyaAsisten(t, riwayat);
      setPesan((p) => [...p, { dari: "bot", teks: jawab }]);
    } catch (e) {
      setGalat((e as Error).message);
    } finally {
      setMenjawab(false);
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void kirim(isi);
  };

  return (
    <div className={pathname === "/" ? "bot bot--beranda" : "bot"}>
      {buka && (
        <section className="bot__panel" role="dialog" aria-label="Asisten AISANCE">
          <header className="bot__kepala">
            <strong>Asisten AISANCE</strong>
            <button type="button" className="bot__tutup" onClick={() => setBuka(false)} aria-label="Tutup asisten">×</button>
          </header>
          <div className="bot__isi" aria-live="polite">
            {pesan.map((p, i) => (
              <p key={i} className={`bot__gelembung bot__gelembung--${p.dari}`}>{p.teks}</p>
            ))}
            {pesan.length === 1 && (
              <div className="bot__usul">
                {USUL.map((u) => (
                  <button key={u} type="button" className="pil-pilih" onClick={() => void kirim(u)}>{u}</button>
                ))}
              </div>
            )}
            {menjawab && <p className="bot__gelembung bot__gelembung--bot bot__mengetik" role="status">Sedang mengetik…</p>}
            {galat && <p className="bot__galat" role="alert">{galat}</p>}
            <div ref={dasar} />
          </div>
          <form className="bot__form" onSubmit={submit}>
            <input ref={kotak} value={isi} onChange={(e) => setIsi(e.target.value)} maxLength={500} placeholder="Tulis pertanyaanmu…" aria-label="Pertanyaan untuk asisten" />
            <button type="submit" className="tombol-pink" disabled={menjawab || !isi.trim()}>Kirim</button>
          </form>
          <p className="bot__catatan">Dijawab AI; cek lagi harga dan stok di halaman produk.</p>
        </section>
      )}
      <button type="button" className="bot__tombol" onClick={() => setBuka((b) => !b)} aria-expanded={buka} aria-label={buka ? "Tutup asisten" : "Buka asisten AISANCE"}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" /></svg>
      </button>
    </div>
  );
}
