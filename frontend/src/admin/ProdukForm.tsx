import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ambilProdukAdminSatu, tambahProduk, ubahProduk, hapusProduk, unggahGambar, pernahDipesan, periksaProduk,
  GalatValidasi, DAFTAR_RAK, DAFTAR_KATEGORI, NAMA_RAK, SET_UKURAN,
  type JenisUkuran, type ProdukAdmin, type ProdukMasukan,
} from "../layanan/adminApi";
import { urlGambar, type Kategori, type Rak } from "../data/katalog";
import { NAMA_KATEGORI } from "../data/semuaProduk";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import KonfirmasiHapus from "./komponen/KonfirmasiHapus";

/*
  Formulir produk: /admin/produk/baru (tambah) dan /admin/produk/:id (ubah).
  Isian: nama, kategori, rak, jenis, harga, deskripsi, foto (pratinjau; mode tiruan disimpan sebagai data URL),
  ukuran & stok per ukuran (baju S–XL, sepatu 40–46, tas "Satu ukuran"), urutan, aktif.
  Hapus lewat jendela konfirmasi; produk yang pernah dipesan hanya dinonaktifkan (aturan kontrak API).
  Validasi berbahasa Indonesia (periksaProduk di adminApi, sama dengan yang dipakai "server").
*/

const JENIS_SARAN = ["Pakaian", "Atasan", "Bawahan", "Luaran", "Sepatu", "Tas", "Aksesori"];
const LABEL_SET: Record<JenisUkuran, string> = { baju: "Baju (S–XL)", sepatu: "Sepatu (40–46)", tas: "Tas (satu ukuran)", kacamata: "Kacamata (Sempit–Lebar)" };

// Baris ukuran di formulir: dijual atau tidak, dan stoknya (teks supaya bisa dikosongkan saat mengetik)
type BarisUkuran = { ukuran: string; dijual: boolean; stok: string };
const barisDariSet = (set: JenisUkuran, stokLama: Record<string, number> = {}): BarisUkuran[] =>
  SET_UKURAN[set].map((u) => ({ ukuran: u, dijual: set === "tas" || u in stokLama || Object.keys(stokLama).length === 0, stok: String(stokLama[u] ?? 0) }));

// Tebak set ukuran dari produk lama
function tebakSet(ukuran: string[]): JenisUkuran {
  if (ukuran.includes("Satu ukuran")) return "tas";
  if (ukuran.some((u) => /^\d+$/.test(u))) return "sepatu";
  if (ukuran.some((u) => u === "Sempit" || u === "Sedang" || u === "Lebar")) return "kacamata";
  return "baju";
}

type Isian = {
  nama: string;
  kategori: Kategori | "";
  rak: Rak | "";
  jenis: string;
  harga: string;
  deskripsi: string;
  gambar: string;
  urutan: string;
  aktif: boolean;
};

const KOSONG: Isian = { nama: "", kategori: "", rak: "", jenis: "", harga: "", deskripsi: "", gambar: "", urutan: "", aktif: true };

export default function ProdukForm() {
  const { id } = useParams();
  const baru = !id;
  const navigasi = useNavigate();
  const [lama, setLama] = useState<ProdukAdmin | null>(null);
  const [tidakAda, setTidakAda] = useState(false);
  const [isian, setIsian] = useState<Isian>(KOSONG);
  const [setUkuran, setSetUkuran] = useState<JenisUkuran>("baju");
  const [baris, setBaris] = useState<BarisUkuran[]>(barisDariSet("baju"));
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [pesanUmum, setPesanUmum] = useState("");
  const [simpan, setSimpan] = useState(false);
  const [unggah, setUnggah] = useState(false);
  const [seret, setSeret] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState<null | { dipesan: boolean }>(null);
  const [hapusProses, setHapusProses] = useState(false);
  const [isiSemua, setIsiSemua] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useJudul(baru ? "Tambah produk · Admin" : `${lama?.nama ?? "Ubah produk"} · Admin`);

  // Mode ubah: muat produk lama ke formulir
  useEffect(() => {
    if (baru) return;
    ambilProdukAdminSatu(id!).then((p) => {
      if (!p) return setTidakAda(true);
      setLama(p);
      setIsian({
        nama: p.nama, kategori: p.kategori, rak: p.rak, jenis: p.jenis, harga: String(p.harga),
        deskripsi: p.deskripsi, gambar: p.gambar, urutan: String(p.urutan), aktif: p.aktif,
      });
      const set = tebakSet(p.ukuran.map((u) => u.ukuran));
      setSetUkuran(set);
      setBaris(barisDariSet(set, Object.fromEntries(p.ukuran.map((u) => [u.ukuran, u.stok]))));
    });
  }, [baru, id]);

  const ubah = <K extends keyof Isian>(k: K, v: Isian[K]) => {
    setIsian((s) => ({ ...s, [k]: v }));
    if (galat[k]) setGalat((g) => ({ ...g, [k]: "" }));
    setPesanUmum(""); // spanduk galat hilang begitu isian mulai diperbaiki
  };

  // Kategori Sepatu/Tas/Kacamata -> set ukuran & rak yang cocok diisikan otomatis (masih bisa diubah)
  function pilihKategori(k: Kategori) {
    ubah("kategori", k);
    if (k === "sepatu" || k === "tas" || k === "kacamata") gantiSet(k);
    if (!isian.rak && (k === "sepatu" || k === "tas" || k === "wanita" || k === "pria" || k === "kacamata")) ubah("rak", k);
    if (!isian.jenis) ubah("jenis", k === "sepatu" ? "Sepatu" : k === "tas" ? "Tas" : k === "kacamata" ? "Aksesori" : "Pakaian");
  }

  function gantiSet(set: JenisUkuran) {
    setSetUkuran(set);
    setBaris(barisDariSet(set));
    setGalat((g) => ({ ...g, ukuran: "" }));
  }

  // ---------- Foto ----------
  async function pakaiFile(file: File | undefined) {
    if (!file) return;
    setUnggah(true);
    try {
      const { gambar } = await unggahGambar(file);
      ubah("gambar", gambar);
    } catch (e) {
      setGalat((g) => ({ ...g, gambar: e instanceof GalatValidasi ? e.galat.gambar ?? e.message : "Foto gagal diproses." }));
    } finally {
      setUnggah(false);
    }
  }
  const lepas = (e: DragEvent) => {
    e.preventDefault();
    setSeret(false);
    pakaiFile(e.dataTransfer.files[0]);
  };

  // ---------- Simpan ----------
  function keMasukan(): ProdukMasukan {
    const angka = (t: string) => (t.trim() === "" ? NaN : Number(t.replace(/\./g, "").replace(",", ".")));
    return {
      nama: isian.nama,
      kategori: isian.kategori as Kategori,
      rak: isian.rak as Rak,
      jenis: isian.jenis,
      harga: angka(isian.harga),
      deskripsi: isian.deskripsi,
      gambar: isian.gambar,
      urutan: isian.urutan.trim() === "" ? undefined : angka(isian.urutan),
      aktif: isian.aktif,
      ukuran: baris.filter((b) => b.dijual).map((b) => ({ ukuran: b.ukuran, stok: angka(b.stok) })),
    };
  }

  function tunjukkanGalat(g: Record<string, string>) {
    setGalat(g);
    // Gulir ke isian salah yang pertama
    requestAnimationFrame(() => {
      const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], .admin-galat');
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) el.focus({ preventScroll: true });
    });
  }

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setPesanUmum("");
    const data = keMasukan();
    const g = periksaProduk(data);
    if (Object.keys(g).length) {
      setPesanUmum("Ada isian yang belum benar. Periksa tulisan merah di bawah.");
      return tunjukkanGalat(g);
    }
    setSimpan(true);
    try {
      const hasil = baru ? await tambahProduk(data) : await ubahProduk(id!, data);
      navigasi("/admin/produk", { state: { pesan: baru ? `"${hasil.nama}" ditambahkan.` : `Perubahan "${hasil.nama}" disimpan.` } });
    } catch (err) {
      setSimpan(false);
      if (err instanceof GalatValidasi) {
        setPesanUmum(err.message);
        tunjukkanGalat(err.galat);
      } else {
        setPesanUmum((err as Error).message || "Gagal menyimpan. Coba lagi.");
      }
    }
  }

  async function mintaHapus() {
    setKonfirmasi({ dipesan: await pernahDipesan(id!) });
  }
  async function jalankanHapus() {
    setHapusProses(true);
    try {
      const r = await hapusProduk(id!);
      navigasi("/admin/produk", { state: { pesan: r.pesan } });
    } catch (err) {
      setHapusProses(false);
      setKonfirmasi(null);
      setPesanUmum((err as Error).message);
    }
  }

  if (tidakAda) {
    return (
      <div className="admin-halaman">
        <h1 className="admin-judul">Produk tidak ditemukan</h1>
        <KartuAdmin>
          <p className="admin-redup">Produk dengan id "{id}" tidak ada. Mungkin sudah dihapus.</p>
          <Link to="/admin/produk" className="admin-tombol admin-tombol--aksen" style={{ marginTop: 16 }}>Kembali ke daftar produk</Link>
        </KartuAdmin>
      </div>
    );
  }
  if (!baru && !lama) return <div className="admin-halaman"><div className="admin-kartu admin-kerangka" aria-busy="true" /></div>;

  const totalStok = baris.filter((b) => b.dijual).reduce((n, b) => n + (Number(b.stok) || 0), 0);
  const hargaAngka = Number(isian.harga.replace(/\./g, ""));
  const fotoUrl = urlGambar(isian.gambar);

  return (
    <form ref={formRef} className="admin-halaman admin-form" onSubmit={kirim} noValidate>
      <div className="admin-halaman__kepala">
        <div>
          <Link to="/admin/produk" className="admin-kembali">← Daftar produk</Link>
          <h1 className="admin-judul">{baru ? "Tambah produk" : "Ubah produk"}</h1>
          {!baru && <p className="admin-redup">id: <code>{id}</code> (tetap, tidak bisa diubah)</p>}
        </div>
        {!baru && lama?.aktif && (
          <Link to={`/produk/${encodeURIComponent(id!)}`} target="_blank" rel="noopener" className="admin-tombol">Lihat di toko ↗</Link>
        )}
      </div>

      {pesanUmum && <div className="admin-banner admin-banner--galat" role="alert">{pesanUmum}</div>}

      <div className="admin-form__grid">
        <div className="admin-form__utama">
          {/* ---------- Info produk ---------- */}
          <KartuAdmin judul="Info produk" urutan={0}>
            <div className="admin-isian">
              <label htmlFor="pf-nama">Nama produk</label>
              <input id="pf-nama" value={isian.nama} onChange={(e) => ubah("nama", e.target.value)} maxLength={80} aria-invalid={!!galat.nama} aria-describedby="pf-nama-g" placeholder="mis. Kemeja Linen Krem" />
              {galat.nama && <p className="admin-galat" id="pf-nama-g">{galat.nama}</p>}
            </div>

            <div className="admin-isian-baris">
              <div className="admin-isian">
                <label htmlFor="pf-kategori">Kategori</label>
                <select id="pf-kategori" value={isian.kategori} onChange={(e) => pilihKategori(e.target.value as Kategori)} aria-invalid={!!galat.kategori} aria-describedby="pf-kategori-g">
                  <option value="" disabled>Pilih kategori</option>
                  {DAFTAR_KATEGORI.map((k) => <option key={k} value={k}>{NAMA_KATEGORI[k]}</option>)}
                </select>
                {galat.kategori && <p className="admin-galat" id="pf-kategori-g">{galat.kategori}</p>}
              </div>
              <div className="admin-isian">
                <label htmlFor="pf-rak">Rak di halaman Koleksi</label>
                <select id="pf-rak" value={isian.rak} onChange={(e) => ubah("rak", e.target.value as Rak)} aria-invalid={!!galat.rak} aria-describedby="pf-rak-g">
                  <option value="" disabled>Pilih rak</option>
                  {DAFTAR_RAK.map((r) => <option key={r} value={r}>{NAMA_RAK[r]}</option>)}
                </select>
                {galat.rak && <p className="admin-galat" id="pf-rak-g">{galat.rak}</p>}
              </div>
            </div>

            <div className="admin-isian-baris">
              <div className="admin-isian">
                <label htmlFor="pf-jenis">Jenis <span className="admin-redup">(opsional)</span></label>
                <input id="pf-jenis" list="pf-jenis-saran" value={isian.jenis} onChange={(e) => ubah("jenis", e.target.value)} placeholder="mis. Atasan" />
                <datalist id="pf-jenis-saran">{JENIS_SARAN.map((j) => <option key={j} value={j} />)}</datalist>
              </div>
              <div className="admin-isian">
                <label htmlFor="pf-harga">Harga</label>
                <div className="admin-awalan">
                  <span aria-hidden="true">Rp</span>
                  <input id="pf-harga" inputMode="numeric" value={isian.harga} onChange={(e) => ubah("harga", e.target.value.replace(/[^\d.]/g, ""))} aria-invalid={!!galat.harga} aria-describedby="pf-harga-g" placeholder="549000" />
                </div>
                {galat.harga ? (
                  <p className="admin-galat" id="pf-harga-g">{galat.harga}</p>
                ) : (
                  <p className="admin-bantuan" id="pf-harga-g">{hargaAngka > 0 ? `Tampil di toko sebagai ${formatRupiah(hargaAngka)}` : "Angka bulat tanpa titik/koma."}</p>
                )}
              </div>
            </div>

            <div className="admin-isian">
              <label htmlFor="pf-deskripsi">Deskripsi</label>
              <textarea id="pf-deskripsi" value={isian.deskripsi} onChange={(e) => ubah("deskripsi", e.target.value)} maxLength={400} rows={4} aria-invalid={!!galat.deskripsi} aria-describedby="pf-deskripsi-g" placeholder="Bahan, potongan, cocok dipakai ke mana…" />
              <p className={galat.deskripsi ? "admin-galat" : "admin-bantuan"} id="pf-deskripsi-g">
                {galat.deskripsi || `${isian.deskripsi.length}/400 huruf`}
              </p>
            </div>
          </KartuAdmin>

          {/* ---------- Ukuran & stok ---------- */}
          <KartuAdmin
            judul="Ukuran & stok"
            urutan={1}
            sub={<span className="admin-redup">Total stok: <strong>{totalStok}</strong></span>}
            aksi={
              <div className="admin-segmen" role="radiogroup" aria-label="Jenis ukuran">
                {(Object.keys(SET_UKURAN) as JenisUkuran[]).map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={setUkuran === s} onClick={() => gantiSet(s)}>{LABEL_SET[s]}</button>
                ))}
              </div>
            }
          >
            {setUkuran !== "tas" && (
              <div className="admin-isi-semua">
                <label htmlFor="pf-isi-semua">Isi semua stok dengan</label>
                <input id="pf-isi-semua" inputMode="numeric" value={isiSemua} onChange={(e) => setIsiSemua(e.target.value.replace(/\D/g, ""))} placeholder="0" />
                <button type="button" className="admin-tombol" disabled={isiSemua === ""} onClick={() => setBaris((bs) => bs.map((b) => (b.dijual ? { ...b, stok: isiSemua } : b)))}>
                  Terapkan
                </button>
              </div>
            )}
            <ul className="admin-ukuran" aria-describedby="pf-ukuran-g">
              {baris.map((b, i) => {
                const set = (ubahan: Partial<BarisUkuran>) => {
                  setBaris((bs) => bs.map((x, j) => (j === i ? { ...x, ...ubahan } : x)));
                  if (galat.ukuran) setGalat((g) => ({ ...g, ukuran: "" }));
                };
                const n = Number(b.stok) || 0;
                return (
                  <li key={b.ukuran} className={b.dijual ? "" : "is-mati"}>
                    <label className="admin-centang">
                      <input type="checkbox" checked={b.dijual} onChange={(e) => set({ dijual: e.target.checked })} disabled={setUkuran === "tas"} />
                      <span className="admin-ukuran__nama">{b.ukuran}</span>
                    </label>
                    <div className="admin-langkah" aria-label={`Stok ukuran ${b.ukuran}`}>
                      <button type="button" onClick={() => set({ stok: String(Math.max(0, n - 1)) })} disabled={!b.dijual || n <= 0} aria-label={`Kurangi stok ${b.ukuran}`}>−</button>
                      <input inputMode="numeric" value={b.stok} disabled={!b.dijual} onChange={(e) => set({ stok: e.target.value.replace(/\D/g, "").slice(0, 4) })} aria-label={`Stok ukuran ${b.ukuran}`} />
                      <button type="button" onClick={() => set({ stok: String(Math.min(9999, n + 1)) })} disabled={!b.dijual} aria-label={`Tambah stok ${b.ukuran}`}>+</button>
                    </div>
                    <span className="admin-ukuran__ket">{!b.dijual ? "Tidak dijual" : n === 0 ? "Habis (dicoret di toko)" : ""}</span>
                  </li>
                );
              })}
            </ul>
            {galat.ukuran && <p className="admin-galat" id="pf-ukuran-g">{galat.ukuran}</p>}
          </KartuAdmin>
        </div>

        <div className="admin-form__samping">
          {/* ---------- Foto ---------- */}
          <KartuAdmin judul="Foto" urutan={2}>
            <div
              className={"admin-foto" + (seret ? " is-seret" : "") + (galat.gambar ? " is-galat" : "")}
              onDragOver={(e) => { e.preventDefault(); setSeret(true); }}
              onDragLeave={() => setSeret(false)}
              onDrop={lepas}
            >
              {fotoUrl ? <img src={fotoUrl} alt="Pratinjau foto produk" /> : (
                <p>Seret foto ke sini<br /><span className="admin-redup">atau pilih dari perangkat</span></p>
              )}
              {unggah && <span className="admin-foto__proses">Memproses foto…</span>}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pakaiFile(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" className="admin-tombol admin-tombol--penuh" onClick={() => fileRef.current?.click()} disabled={unggah} style={{ marginTop: 12 }}>
              {isian.gambar ? "Ganti foto" : "Pilih foto"}
            </button>
            {galat.gambar ? (
              <p className="admin-galat">{galat.gambar}</p>
            ) : (
              <p className="admin-bantuan">JPG, PNG, atau WebP, maks. 8 MB. Diperkecil otomatis. Latar putih/transparan paling rapi di rak.</p>
            )}
          </KartuAdmin>

          {/* ---------- Tampil di toko ---------- */}
          <KartuAdmin judul="Tampil di toko" urutan={3}>
            <div className="admin-baris-saklar">
              <div>
                <strong>{isian.aktif ? "Aktif" : "Nonaktif"}</strong>
                <p className="admin-bantuan">{isian.aktif ? "Tampil di Koleksi, pencarian, dan bisa dibeli." : "Disembunyikan dari toko."}</p>
              </div>
              <button type="button" role="switch" aria-checked={isian.aktif} aria-label="Produk aktif" className="admin-saklar" onClick={() => ubah("aktif", !isian.aktif)}>
                <span />
              </button>
            </div>
            <div className="admin-isian">
              <label htmlFor="pf-urutan">Urutan di rak <span className="admin-redup">(opsional)</span></label>
              <input id="pf-urutan" inputMode="numeric" value={isian.urutan} onChange={(e) => ubah("urutan", e.target.value.replace(/\D/g, ""))} aria-invalid={!!galat.urutan} placeholder={baru ? "otomatis paling akhir" : ""} />
              <p className={galat.urutan ? "admin-galat" : "admin-bantuan"}>{galat.urutan || "Angka kecil tampil lebih dulu di raknya."}</p>
            </div>
            <p className="admin-bantuan">Produk baru tampil di Koleksi, pencarian, Detail Produk, dan keranjang, tetapi tidak di section Beranda yang beranimasi.</p>
          </KartuAdmin>

          {!baru && (
            <KartuAdmin judul="Hapus produk" urutan={4} className="admin-kartu--bahaya">
              <p className="admin-bantuan">Produk yang pernah dipesan tidak bisa dihapus, hanya dinonaktifkan, supaya riwayat pesanan tetap utuh.</p>
              <button type="button" className="admin-tombol admin-tombol--bahaya admin-tombol--penuh" onClick={mintaHapus}>Hapus produk</button>
            </KartuAdmin>
          )}
        </div>
      </div>

      {/* Tombol simpan (menempel di bawah layar HP) */}
      <div className="admin-form__aksi">
        <Link to="/admin/produk" className="admin-tombol">Batal</Link>
        <button type="submit" className="admin-tombol admin-tombol--aksen" disabled={simpan || unggah}>
          {simpan ? "Menyimpan…" : baru ? "Simpan produk" : "Simpan perubahan"}
        </button>
      </div>

      {konfirmasi && (
        <KonfirmasiHapus
          judul={konfirmasi.dipesan ? "Nonaktifkan produk ini?" : "Hapus produk ini?"}
          labelYa={konfirmasi.dipesan ? "Ya, nonaktifkan" : "Ya, hapus"}
          proses={hapusProses}
          ya={jalankanHapus}
          batal={() => setKonfirmasi(null)}
        >
          {konfirmasi.dipesan ? (
            <p><strong>{lama?.nama}</strong> sudah pernah dipesan, jadi tidak dihapus. Produk akan <strong>dinonaktifkan</strong> dan tidak tampil lagi di toko. Bisa diaktifkan kembali kapan saja.</p>
          ) : (
            <p><strong>{lama?.nama}</strong> akan dihapus dari katalog. Tindakan ini <strong>tidak bisa dibatalkan</strong>.</p>
          )}
        </KonfirmasiHapus>
      )}
    </form>
  );
}
