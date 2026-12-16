import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import gsap from "gsap";
import { useAkun } from "../../context/AkunContext";
import {
  ambilRingkasanProduk,
  ambilUlasanProduk,
  bolehMengulas,
  formatRata,
  hapusUlasan,
  kirimUlasan,
  ubahUlasan,
  type HasilBoleh,
  type RingkasanRating,
  type Ulasan,
} from "../../layanan/ulasanApi";
import { useVersiUlasan } from "../../hooks/useUlasan";
import { BarisBintang } from "../../components/Bintang";
import PilihBintang from "./PilihBintang";
import "./Ulasan.css";

/*
  Ulasan di halaman Detail Produk:
  - kiri: ringkasan (rata-rata besar, jumlah ulasan, batang sebaran 5 sampai 1);
  - kanan: formulir (hanya aktif kalau bolehMengulas), lalu daftar ulasan terbaru dulu.
  Ulasan milik akun yang sedang masuk bisa diubah / dihapus di tempat.
*/

const tanggalPendek = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const LABEL_BINTANG = ["", "Kurang", "Biasa saja", "Lumayan", "Bagus", "Suka banget"];

export default function UlasanProduk({ produkId }: { produkId: string }) {
  const { pengguna } = useAkun();
  const lokasi = useLocation();
  const versi = useVersiUlasan();
  const [ringkasan, setRingkasan] = useState<RingkasanRating | null>(null);
  const [daftar, setDaftar] = useState<Ulasan[]>([]);
  const [izin, setIzin] = useState<HasilBoleh | null>(null);
  const [info, setInfo] = useState(""); // pesan setelah ulasan terkirim (formulirnya sudah hilang)
  const akarRef = useRef<HTMLElement>(null);
  const sudahMasuk = useRef(false);

  // Muat ulang tiap produk / akun / data ulasan berubah
  useEffect(() => {
    let aktif = true;
    Promise.all([ambilRingkasanProduk(produkId), ambilUlasanProduk(produkId), bolehMengulas(pengguna?.email, produkId)]).then(([r, d, b]) => {
      if (!aktif) return;
      setRingkasan(r);
      setDaftar(d);
      setIzin(b);
    });
    return () => {
      aktif = false;
    };
  }, [produkId, pengguna?.email, versi]);

  // Animasi masuk sekali saat terlihat: batang sebaran tumbuh dari kiri, ulasan naik pelan
  useEffect(() => {
    const akar = akarRef.current;
    if (!akar || !ringkasan || sudahMasuk.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        sudahMasuk.current = true;
        gsap.from(akar.querySelectorAll(".ulasan__batang i"), { scaleX: 0, duration: 0.9, ease: "power3.out", stagger: 0.06 });
        gsap.from(akar.querySelectorAll(".ulasan__item"), { y: 14, opacity: 0, duration: 0.6, ease: "power2.out", stagger: 0.07, delay: 0.15 });
      },
      { threshold: 0.2 }
    );
    io.observe(akar);
    return () => io.disconnect();
  }, [ringkasan]);

  const milikSaya = daftar.filter((u) => pengguna && u.userId === String(pengguna.id));

  return (
    <section className="ulasan" aria-labelledby="ulasan-judul" ref={akarRef}>
      <p className="halaman__label">Dari yang sudah beli</p>
      <h2 className="ulasan__judul" id="ulasan-judul">Ulasan pembeli</h2>

      <div className="ulasan__tata">
        {/* ---------- Ringkasan ---------- */}
        <div className="ulasan__ringkas">
          {ringkasan && ringkasan.jumlah > 0 ? (
            <>
              <p className="ulasan__angka">
                {formatRata(ringkasan.rata)}
                <span>/5</span>
              </p>
              <BarisBintang nilai={ringkasan.rata} ukuran={20} />
              <p className="ulasan__jumlah">{ringkasan.jumlah} ulasan</p>
              <ul className="ulasan__sebaran" aria-label="Sebaran bintang">
                {[5, 4, 3, 2, 1].map((b) => {
                  const n = ringkasan.sebaran[b - 1];
                  const persen = (n / ringkasan.jumlah) * 100;
                  return (
                    <li key={b} aria-label={`${b} bintang: ${n} ulasan`}>
                      <span aria-hidden="true">{b}</span>
                      <span className="ulasan__batang" aria-hidden="true">
                        <i style={{ width: `${persen}%` }} />
                      </span>
                      <span aria-hidden="true">{n}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="ulasan__belum">Belum ada ulasan. Jadilah yang pertama setelah barangmu sampai.</p>
          )}
        </div>

        <div className="ulasan__kanan">
          {/* ---------- Formulir / alasan ---------- */}
          {izin?.boleh && pengguna ? (
            <FormUlasan
              key={`baru-${izin.pesananId}`}
              judul="Tulis ulasanmu"
              catatan={`Untuk pesanan ${izin.pesananId}`}
              labelKirim="Kirim ulasan"
              kirim={(bintang, komentar) =>
                kirimUlasan({ produkId, userId: String(pengguna.id), namaPengguna: pengguna.nama, bintang, komentar }).then(() => {
                  setInfo("Terima kasih, ulasanmu sudah tampil di bawah.");
                  return "";
                })
              }
            />
          ) : (
            izin &&
            milikSaya.length === 0 && (
              <div className="ulasan__kunci">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10.5" width="14" height="10" rx="2" />
                  <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" />
                </svg>
                <p>
                  {izin.alasan}{" "}
                  {!pengguna && <Link to={`/masuk?ke=${encodeURIComponent(lokasi.pathname)}`}>Masuk</Link>}
                </p>
              </div>
            )
          )}

          <p className="ulasan__terkirim" role="status">{info}</p>

          {/* ---------- Daftar ---------- */}
          {daftar.length > 0 && (
            <ol className="ulasan__daftar">
              {daftar.map((u) => (
                <ItemUlasan key={u.id} ulasan={u} milik={!!pengguna && u.userId === String(pengguna.id)} userId={pengguna?.id ? String(pengguna.id) : ""} />
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

// Satu ulasan; milik sendiri -> tombol Ubah / Hapus
function ItemUlasan({ ulasan: u, milik, userId }: { ulasan: Ulasan; milik: boolean; userId: string }) {
  const [mode, setMode] = useState<"lihat" | "ubah" | "hapus">("lihat");
  const [galat, setGalat] = useState("");

  if (mode === "ubah") {
    return (
      <li className="ulasan__item is-ubah">
        <FormUlasan
          judul="Ubah ulasanmu"
          awal={{ bintang: u.bintang, komentar: u.komentar }}
          labelKirim="Simpan perubahan"
          batal={() => setMode("lihat")}
          kirim={(bintang, komentar) => ubahUlasan(u.id, userId, { bintang, komentar }).then(() => "")}
        />
      </li>
    );
  }

  return (
    <li className="ulasan__item">
      <div className="ulasan__kepala">
        <span className="ulasan__inisial" aria-hidden="true">{u.namaPengguna.trim().charAt(0).toUpperCase()}</span>
        <div>
          <p className="ulasan__nama">
            {u.namaPengguna}
            {milik && <span className="ulasan__milik">Ulasanmu</span>}
          </p>
          <p className="ulasan__meta">
            <BarisBintang nilai={u.bintang} ukuran={13} label={`${u.bintang} dari 5 bintang`} />
            <time dateTime={u.tanggal}>{tanggalPendek(u.tanggal)}</time>
          </p>
        </div>
      </div>
      <p className="ulasan__komentar">{u.komentar}</p>
      <p className="ulasan__terverifikasi">Pembeli terverifikasi</p>

      {milik && mode === "lihat" && (
        <div className="ulasan__aksi">
          <button type="button" onClick={() => setMode("ubah")}>Ubah</button>
          <button type="button" onClick={() => setMode("hapus")}>Hapus</button>
        </div>
      )}
      {milik && mode === "hapus" && (
        <div className="ulasan__aksi is-yakin" role="group" aria-label="Konfirmasi hapus ulasan">
          <span>Hapus ulasan ini? Tidak bisa dibatalkan.</span>
          <button
            type="button"
            className="is-bahaya"
            autoFocus
            onClick={() => hapusUlasan(u.id, userId).catch((e: Error) => setGalat(e.message))}
          >
            Ya, hapus
          </button>
          <button type="button" onClick={() => setMode("lihat")}>Batal</button>
        </div>
      )}
      {galat && <p className="ulasan__galat" role="alert">{galat}</p>}
    </li>
  );
}

// Formulir bintang + komentar (dipakai untuk ulasan baru & mengubah)
function FormUlasan(p: {
  judul: string;
  catatan?: string;
  awal?: { bintang: number; komentar: string };
  labelKirim: string;
  kirim: (bintang: number, komentar: string) => Promise<string>;
  batal?: () => void;
}) {
  const [bintang, setBintang] = useState(p.awal?.bintang ?? 0);
  const [komentar, setKomentar] = useState(p.awal?.komentar ?? "");
  const [galat, setGalat] = useState("");
  const [info, setInfo] = useState("");
  const [proses, setProses] = useState(false);

  async function serahkan(e: FormEvent) {
    e.preventDefault();
    if (!bintang) return setGalat("Pilih jumlah bintang dulu, ya.");
    setProses(true);
    setGalat("");
    try {
      const pesan = await p.kirim(bintang, komentar);
      setInfo(pesan);
      p.batal?.();
    } catch (err) {
      setGalat((err as Error).message);
    } finally {
      setProses(false);
    }
  }

  return (
    <form className="ulasan__form" onSubmit={serahkan} noValidate>
      <p className="ulasan__form-judul">{p.judul}</p>
      {p.catatan && <p className="ulasan__form-catatan">{p.catatan}</p>}
      <PilihBintang nilai={bintang} ubah={(b) => { setBintang(b); setGalat(""); }} />
      <p className="ulasan__label-bintang" aria-hidden="true">{LABEL_BINTANG[bintang] || "Ketuk bintang"}</p>
      <label className="ulasan__kolom">
        <span>Komentar</span>
        <textarea
          value={komentar}
          onChange={(e) => setKomentar(e.target.value)}
          rows={3}
          maxLength={600}
          placeholder="Ukurannya pas? Bahannya bagaimana setelah dicuci?"
          required
        />
      </label>
      <div className="ulasan__form-aksi">
        <button type="submit" className="tombol-pink" disabled={proses}>{proses ? "Menyimpan…" : p.labelKirim}</button>
        {p.batal && <button type="button" className="tombol-garis" onClick={p.batal}>Batal</button>}
      </div>
      <p className="ulasan__status" aria-live="polite">
        {galat && <span className="ulasan__galat">{galat}</span>}
        {info}
      </p>
    </form>
  );
}
