import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ambilLook, ubahLook, lookBawaan, GalatValidasi, DAFTAR_RAK, NAMA_RAK, type JenisLook, type LookTersimpan } from "../layanan/adminApi";
import { semuaKatalog, urlGambar, cariKatalog, type ProdukKatalog } from "../data/katalog";
import { LOOK_HERO } from "../data/lookHero";
import { LOOK_PRIA } from "../data/lookPria";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";

/*
  Atur Look (/admin/look) — isi 3 produk tiap look Hero (9) dan Intro Pria (6).
  - Pratinjau foto model dengan titik 1–3 di posisi badan (posisi titik tetap milik tampilan).
  - Tiap titik: pilih produk (dikelompokkan per rak, hanya yang aktif) dan atur urutan (↑ ↓).
  - Simpan per look; "Kembalikan bawaan" memakai isi dari seed. Hasilnya langsung dipakai Hero & Intro Pria.
*/

type LookAdmin = LookTersimpan & { fotoUrl: string };

// Foto model & posisi titik dari data tampilan
function tampilan(jenis: JenisLook, urutan: number) {
  if (jenis === "hero") {
    const l = LOOK_HERO[urutan - 1];
    return { foto: l?.gambar ?? "", titik: l?.baju.map((b) => b.titik) ?? [] };
  }
  const l = LOOK_PRIA[urutan - 1];
  return { foto: l?.gambar ?? "", titik: l?.titik ?? [] };
}

function KartuLook({ look, produkAktif, saatSimpan }: { look: LookAdmin; produkAktif: ProdukKatalog[]; saatSimpan: (pesan: string) => void }) {
  const [draf, setDraf] = useState<string[]>(look.produk);
  const [tersimpan, setTersimpan] = useState<string[]>(look.produk);
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState(false);
  const [sorot, setSorot] = useState<number | null>(null);
  const { foto, titik } = tampilan(look.jenis, look.urutan);
  const bawaan = lookBawaan(look.jenis, look.urutan);
  const berubah = draf.join() !== tersimpan.join();
  const samaBawaan = draf.join() === bawaan.join();

  const ganti = (k: number, id: string) => {
    setDraf((d) => d.map((x, i) => (i === k ? id : x)));
    setGalat("");
  };
  const tukar = (a: number, b: number) => {
    setDraf((d) => {
      const n = [...d];
      [n[a], n[b]] = [n[b], n[a]];
      return n;
    });
    setGalat("");
  };

  async function simpan() {
    setProses(true);
    try {
      const hasil = await ubahLook(look.jenis, look.urutan, draf);
      setTersimpan(hasil.produk);
      saatSimpan(`Look "${look.nama}" disimpan. Beranda memakai isi baru saat halaman dibuka lagi.`);
    } catch (e) {
      setGalat(e instanceof GalatValidasi ? e.message : "Gagal menyimpan. Coba lagi.");
    } finally {
      setProses(false);
    }
  }

  return (
    <KartuAdmin className="look-kartu" urutan={look.urutan % 6}>
      <div className="look-kartu__isi">
        {/* Pratinjau foto model + titik */}
        <figure className="look-pratinjau">
          <div className="look-pratinjau__bingkai">
            <img src={foto || look.fotoUrl} alt={`Model look ${look.nama}`} loading="lazy" />
            {titik.map((t, i) => (
              <span
                key={i}
                className={"look-pratinjau__titik" + (sorot === i ? " is-sorot" : "")}
                style={{ left: `${t[0]}%`, top: `${t[1]}%` }}
                aria-hidden="true"
              >
                {i + 1}
              </span>
            ))}
          </div>
          <figcaption>
            <span className="admin-label">{look.jenis === "hero" ? "Hero" : "Intro Pria"} · {String(look.urutan).padStart(2, "0")}</span>
            <strong>{look.nama}</strong>
          </figcaption>
        </figure>

        {/* Tiga titik */}
        <ol className="look-slot">
          {draf.map((id, k) => {
            const p = cariKatalog(id);
            const nonaktif = p && !p.aktif;
            const kembar = draf.indexOf(id) !== k;
            return (
              <li key={k} onMouseEnter={() => setSorot(k)} onMouseLeave={() => setSorot(null)} onFocus={() => setSorot(k)} onBlur={() => setSorot(null)}>
                <span className="look-slot__nomor" aria-hidden="true">{k + 1}</span>
                <span className="admin-daftar__foto">{p && <img src={urlGambar(p.gambar)} alt="" loading="lazy" />}</span>
                <div className="look-slot__pilih">
                  <label className="admin-label" htmlFor={`look-${look.jenis}-${look.urutan}-${k}`}>Titik {k + 1}</label>
                  <select id={`look-${look.jenis}-${look.urutan}-${k}`} value={id} onChange={(e) => ganti(k, e.target.value)} aria-invalid={!!(nonaktif || kembar)}>
                    {!p && <option value={id}>(produk sudah dihapus)</option>}
                    {nonaktif && <option value={id}>{p.nama} (nonaktif)</option>}
                    {DAFTAR_RAK.map((r) => (
                      <optgroup key={r} label={NAMA_RAK[r]}>
                        {produkAktif.filter((x) => x.rak === r).map((x) => (
                          <option key={x.id} value={x.id}>{x.nama} · {formatRupiah(x.harga)}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {(nonaktif || !p) && <small className="admin-galat">Ganti: produk ini tidak tampil di toko.</small>}
                  {kembar && <small className="admin-galat">Produk ini sudah dipakai di titik lain.</small>}
                </div>
                <div className="look-slot__urut">
                  <button type="button" onClick={() => tukar(k, k - 1)} disabled={k === 0} aria-label={`Naikkan titik ${k + 1}`}>↑</button>
                  <button type="button" onClick={() => tukar(k, k + 1)} disabled={k === draf.length - 1} aria-label={`Turunkan titik ${k + 1}`}>↓</button>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="look-kartu__kaki">
        <span className={galat ? "admin-galat" : "admin-bantuan"} role={galat ? "alert" : undefined}>
          {galat || (berubah ? "Ada perubahan yang belum disimpan." : samaBawaan ? "Isi bawaan." : "Sudah diubah dari bawaan.")}
        </span>
        <div className="look-kartu__aksi">
          {!samaBawaan && (
            <button type="button" className="admin-tautan" onClick={() => { setDraf(bawaan); setGalat(""); }}>Kembalikan bawaan</button>
          )}
          {berubah && (
            <button type="button" className="admin-tombol" onClick={() => { setDraf(tersimpan); setGalat(""); }}>Batal</button>
          )}
          <button type="button" className="admin-tombol admin-tombol--aksen" onClick={simpan} disabled={!berubah || proses}>
            {proses ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </div>
    </KartuAdmin>
  );
}

export default function LookAtur() {
  useJudul("Look · Admin");
  const [sp, setSp] = useSearchParams();
  const jenis: JenisLook = sp.get("jenis") === "pria" ? "pria" : "hero";
  const [daftar, setDaftar] = useState<LookAdmin[] | null>(null);
  const [pesan, setPesan] = useState("");
  const produkAktif = useMemo(() => semuaKatalog().filter((p) => p.aktif).sort((a, b) => a.nama.localeCompare(b.nama, "id")), []);

  useEffect(() => {
    setDaftar(null);
    ambilLook(jenis).then(setDaftar);
  }, [jenis]);

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Tampilan beranda</p>
          <h1 className="admin-judul">Look</h1>
        </div>
        <p className="admin-catatan">Titik 1–3 menempel di posisi badan model. Pilih produk yang cocok dengan posisi titiknya.</p>
      </div>

      {pesan && (
        <div className="admin-banner" role="status">
          <span>{pesan}</span>
          <button type="button" onClick={() => setPesan("")} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <div className="admin-tab-status" role="tablist" aria-label="Jenis look">
        <button type="button" role="tab" aria-selected={jenis === "hero"} onClick={() => setSp({}, { replace: true })}>
          Hero <span>9</span>
        </button>
        <button type="button" role="tab" aria-selected={jenis === "pria"} onClick={() => setSp({ jenis: "pria" }, { replace: true })}>
          Intro Pria <span>6</span>
        </button>
      </div>

      {!daftar ? (
        <div className="admin-kartu admin-kerangka" aria-busy="true" />
      ) : (
        <div className="look-grid">
          {daftar.map((l) => (
            <KartuLook key={`${l.jenis}-${l.urutan}`} look={l} produkAktif={produkAktif} saatSimpan={setPesan} />
          ))}
        </div>
      )}
    </div>
  );
}
