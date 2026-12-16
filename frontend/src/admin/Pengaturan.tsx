import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import { ambilPengaturan, simpanPengaturan, periksaPengaturan, GalatValidasi, AMBANG_BAWAAN } from "../layanan/adminApi";
import { semuaKatalog } from "../data/katalog";
import { NAMA_TOKO } from "../data/toko";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import type { KonteksAdmin, Tema } from "./LayoutAdmin";

/*
  Pengaturan (/admin/pengaturan) — disimpan di localStorage (mode tiruan).
  - Tema admin terang/gelap: langsung berlaku (sama dengan tombol di bilah atas).
  - Brand: hanya ditampilkan (tetap di src/data/toko.ts, juga menempel di video Cerita).
  - Ambang "stok menipis" (bawaan 5): dipakai Dasbor & daftar Produk.
*/

export default function Pengaturan() {
  useJudul("Pengaturan · Admin");
  const { tema, setTema } = useOutletContext<KonteksAdmin>();
  const [ambang, setAmbang] = useState("");
  const [tersimpan, setTersimpan] = useState<{ ambangStok: number } | null>(null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [pesan, setPesan] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    ambilPengaturan().then((p) => {
      setTersimpan(p);
      setAmbang(String(p.ambangStok));
    });
  }, []);

  const ambangAngka = Number(ambang);
  // Berapa ukuran yang akan dianggap "menipis" dengan ambang yang sedang diketik
  const jumlahMenipis = useMemo(() => {
    if (!Number.isInteger(ambangAngka) || ambangAngka < 1) return null;
    return semuaKatalog()
      .filter((p) => p.aktif)
      .reduce((n, p) => n + p.ukuran.filter((u) => u.stok > 0 && u.stok <= ambangAngka).length, 0);
  }, [ambangAngka]);

  const berubah = !!tersimpan && ambangAngka !== tersimpan.ambangStok;

  async function simpan(e: FormEvent) {
    e.preventDefault();
    setPesan("");
    const data = { ambangStok: ambang.trim() === "" ? NaN : ambangAngka };
    const g = periksaPengaturan(data);
    setGalat(g);
    if (Object.keys(g).length) return;
    setProses(true);
    try {
      const hasil = await simpanPengaturan(data);
      setTersimpan(hasil);
      setPesan("Pengaturan disimpan.");
    } catch (err) {
      if (err instanceof GalatValidasi) setGalat(err.galat);
      else setPesan("Gagal menyimpan. Penyimpanan browser mungkin penuh.");
    } finally {
      setProses(false);
    }
  }

  const PILIHAN_TEMA: { kunci: Tema; label: string; ket: string }[] = [
    { kunci: "terang", label: "Terang", ket: "Latar pasir, kartu putih hangat (bawaan)" },
    { kunci: "gelap", label: "Gelap", ket: "Latar mocha tua, nyaman di malam hari" },
  ];

  return (
    <form className="admin-halaman admin-form" onSubmit={simpan} noValidate>
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Panel admin</p>
          <h1 className="admin-judul">Pengaturan</h1>
        </div>
      </div>

      {pesan && (
        <div className="admin-banner" role="status">
          <span>{pesan}</span>
          <button type="button" onClick={() => setPesan("")} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <div className="admin-form__grid">
        <div className="admin-form__utama">
          {/* ---------- Toko ---------- */}
          <KartuAdmin judul="Toko" urutan={0}>
            <div className="pengaturan-pratinjau" aria-label="Brand yang dipakai">
              <span className="pengaturan-pratinjau__nama">{NAMA_TOKO}</span>
              <span className="admin-redup">Tampil di navbar, footer, Hero, judul tab, dan video Cerita</span>
            </div>
            <p className="admin-bantuan" style={{ marginTop: 12 }}>Nama brand tetap, diatur di kode (src/data/toko.ts).</p>
          </KartuAdmin>

          {/* ---------- Stok ---------- */}
          <KartuAdmin judul="Stok" urutan={1}>
            <div className="admin-isian">
              <label htmlFor="pg-ambang">Ambang "stok menipis"</label>
              <div className="admin-langkah" style={{ alignSelf: "flex-start" }}>
                <button type="button" onClick={() => setAmbang(String(Math.max(1, (ambangAngka || 1) - 1)))} disabled={ambangAngka <= 1} aria-label="Kurangi ambang">−</button>
                <input id="pg-ambang" inputMode="numeric" value={ambang} onChange={(e) => { setAmbang(e.target.value.replace(/\D/g, "").slice(0, 2)); setGalat((g) => ({ ...g, ambangStok: "" })); }} aria-invalid={!!galat.ambangStok} aria-describedby="pg-ambang-g" />
                <button type="button" onClick={() => setAmbang(String(Math.min(50, (ambangAngka || 0) + 1)))} disabled={ambangAngka >= 50} aria-label="Tambah ambang">+</button>
              </div>
              <p className={galat.ambangStok ? "admin-galat" : "admin-bantuan"} id="pg-ambang-g">
                {galat.ambangStok ||
                  `Ukuran dengan stok 1–${ambangAngka || "?"} ditandai "menipis" di Dasbor dan daftar Produk.` +
                    (jumlahMenipis !== null ? ` Saat ini ada ${jumlahMenipis} ukuran yang menipis.` : "")}
              </p>
            </div>
            {ambangAngka !== AMBANG_BAWAAN && (
              <button type="button" className="admin-tautan" onClick={() => setAmbang(String(AMBANG_BAWAAN))}>Kembalikan ke {AMBANG_BAWAAN}</button>
            )}
          </KartuAdmin>
        </div>

        <div className="admin-form__samping">
          {/* ---------- Tema ---------- */}
          <KartuAdmin judul="Tema panel admin" urutan={2}>
            <div className="pengaturan-tema" role="radiogroup" aria-label="Tema panel admin">
              {PILIHAN_TEMA.map((t) => (
                <button key={t.kunci} type="button" role="radio" aria-checked={tema === t.kunci} className={`pengaturan-tema__pilih pengaturan-tema__pilih--${t.kunci}`} onClick={() => setTema(t.kunci)}>
                  <span className="pengaturan-tema__contoh" aria-hidden="true"><i /><i /><i /></span>
                  <strong>{t.label}</strong>
                  <small>{t.ket}</small>
                </button>
              ))}
            </div>
            <p className="admin-bantuan">Langsung berlaku dan diingat browser ini. Bisa juga lewat tombol bulan/matahari di bilah atas. Tema toko tidak berubah.</p>
          </KartuAdmin>
        </div>
      </div>

      <div className="admin-form__aksi">
        <span className="admin-bantuan" style={{ marginRight: "auto", alignSelf: "center" }}>{berubah ? "Ada perubahan yang belum disimpan." : ""}</span>
        <button type="submit" className="admin-tombol admin-tombol--aksen" disabled={!berubah || proses}>
          {proses ? "Menyimpan…" : "Simpan pengaturan"}
        </button>
      </div>
    </form>
  );
}
