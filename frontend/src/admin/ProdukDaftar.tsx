import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ambilProdukAdmin, ubahProduk, ambangStok, DAFTAR_RAK, NAMA_RAK, type ProdukAdmin } from "../layanan/adminApi";
import { formatRupiah } from "../data/format";
import { normalisasi } from "../data/cari";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import KolomCari from "./komponen/KolomCari";
import TabelData, { type Kolom } from "./komponen/TabelData";

/*
  Daftar produk admin (/admin/produk).
  Tabel: foto, nama, rak, harga, total stok, saklar Aktif. Cari, filter rak/stok/status, urutkan, 10 baris per halaman.
  Semua pilihan disimpan di alamat halaman (?q=&rak=&stok=&status=&urut=&hal=), jadi tautan
  "Kelola stok" dari Dasbor (/admin/produk?stok=menipis) dan kolom cari di bilah atas langsung bekerja.
*/

const PER_HALAMAN = 10;
type KolomUrut = "urutan" | "nama" | "rak" | "harga" | "stok";

// Status stok satu produk
function infoStok(p: ProdukAdmin, ambang: number) {
  if (p.totalStok === 0) return { kode: "habis" as const, label: "Habis" };
  const tipis = p.ukuran.filter((u) => u.stok > 0 && u.stok <= ambang).length;
  if (tipis > 0) return { kode: "menipis" as const, label: `${tipis} ukuran menipis` };
  return { kode: "aman" as const, label: "" };
}

export default function ProdukDaftar() {
  useJudul("Produk · Admin");
  const [sp, setSp] = useSearchParams();
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const [semua, setSemua] = useState<ProdukAdmin[] | null>(null);
  const [pesan, setPesan] = useState<string>((lokasi.state as { pesan?: string } | null)?.pesan ?? "");
  const ambang = ambangStok();

  // Baca pilihan dari alamat
  const q = sp.get("q") ?? "";
  const rak = sp.get("rak") ?? "";
  const stok = sp.get("stok") ?? "";
  const status = sp.get("status") ?? "";
  const [kolomUrut, arahUrut] = (sp.get("urut") ?? "urutan-naik").split("-") as [KolomUrut, "naik" | "turun"];
  const hal = Math.max(1, Number(sp.get("hal")) || 1);

  function atur(baru: Record<string, string>, tetapHalaman = false) {
    const s = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(baru)) v ? s.set(k, v) : s.delete(k);
    if (!tetapHalaman) s.delete("hal"); // filter berubah -> kembali ke halaman 1
    setSp(s, { replace: true });
  }

  const muat = () => ambilProdukAdmin().then(setSemua);
  useEffect(() => {
    muat();
    // Pesan dari formulir (disimpan/dihapus) cukup sekali: bersihkan state navigasi
    if (lokasi.state) navigasi(lokasi.pathname + lokasi.search, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Saring + urutkan
  const hasil = useMemo(() => {
    if (!semua) return [];
    const kata = normalisasi(q).split(" ").filter(Boolean);
    const daftar = semua.filter((p) => {
      const teks = normalisasi(`${p.nama} ${p.id} ${p.jenis} ${NAMA_RAK[p.rak]}`);
      if (kata.length && !kata.every((k) => teks.includes(k))) return false;
      if (rak && p.rak !== rak) return false;
      const st = infoStok(p, ambang).kode;
      if (stok === "menipis" && st !== "menipis") return false;
      if (stok === "habis" && st !== "habis") return false;
      if (status === "aktif" && !p.aktif) return false;
      if (status === "nonaktif" && p.aktif) return false;
      return true;
    });
    const arah = arahUrut === "turun" ? -1 : 1;
    const banding: Record<KolomUrut, (a: ProdukAdmin, b: ProdukAdmin) => number> = {
      urutan: (a, b) => DAFTAR_RAK.indexOf(a.rak) - DAFTAR_RAK.indexOf(b.rak) || a.urutan - b.urutan,
      nama: (a, b) => a.nama.localeCompare(b.nama, "id"),
      rak: (a, b) => DAFTAR_RAK.indexOf(a.rak) - DAFTAR_RAK.indexOf(b.rak) || a.nama.localeCompare(b.nama, "id"),
      harga: (a, b) => a.harga - b.harga,
      stok: (a, b) => a.totalStok - b.totalStok,
    };
    return daftar.sort((a, b) => banding[kolomUrut](a, b) * arah);
  }, [semua, q, rak, stok, status, kolomUrut, arahUrut, ambang]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halaman = Math.min(hal, totalHalaman);
  const isiHalaman = hasil.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);

  async function saklarAktif(p: ProdukAdmin) {
    try {
      await ubahProduk(p.id, { aktif: !p.aktif });
      setPesan(p.aktif ? `"${p.nama}" dinonaktifkan dan tidak tampil di toko.` : `"${p.nama}" aktif lagi dan tampil di toko.`);
      muat();
    } catch (e) {
      setPesan((e as Error).message);
    }
  }

  const kolom: Kolom<ProdukAdmin>[] = [
    {
      kunci: "foto",
      judul: "Foto",
      isi: (p) => <span className="admin-daftar__foto"><img src={p.gambarUrl} alt="" loading="lazy" /></span>,
    },
    {
      kunci: "nama",
      judul: "Produk",
      urut: true,
      isi: (p) => (
        <span className="admin-sel-produk">
          <Link to={`/admin/produk/${encodeURIComponent(p.id)}`}>{p.nama}</Link>
          <small>{p.id} · {p.jenis}{p.dibuatAdmin ? " · baru" : ""}</small>
        </span>
      ),
    },
    { kunci: "rak", judul: "Rak", urut: true, isi: (p) => <span className="admin-lencana">{NAMA_RAK[p.rak]}</span> },
    { kunci: "harga", judul: "Harga", urut: true, kelas: "angka", isi: (p) => formatRupiah(p.harga) },
    {
      kunci: "stok",
      judul: "Stok",
      urut: true,
      kelas: "angka",
      isi: (p) => {
        const info = infoStok(p, ambang);
        return (
          <span className="admin-sel-stok">
            <strong>{p.totalStok}</strong>
            {info.kode !== "aman" && <span className={`admin-status admin-status--${info.kode === "habis" ? "batal" : "diproses"}`}>{info.label}</span>}
          </span>
        );
      },
    },
    {
      kunci: "aktif",
      judul: "Aktif",
      isi: (p) => (
        <button
          type="button"
          role="switch"
          aria-checked={p.aktif}
          aria-label={`${p.aktif ? "Nonaktifkan" : "Aktifkan"} ${p.nama}`}
          className="admin-saklar"
          onClick={() => saklarAktif(p)}
        >
          <span />
        </button>
      ),
    },
    {
      kunci: "aksi",
      judul: "",
      kelas: "angka",
      isi: (p) => <Link to={`/admin/produk/${encodeURIComponent(p.id)}`} className="admin-tautan">Ubah</Link>,
    },
  ];

  const jumlahNonaktif = semua?.filter((p) => !p.aktif).length ?? 0;
  const adaFilter = q || rak || stok || status;

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Katalog</p>
          <h1 className="admin-judul">Produk</h1>
        </div>
        <Link to="/admin/produk/baru" className="admin-tombol admin-tombol--aksen">+ Tambah produk</Link>
      </div>

      {pesan && (
        <div className="admin-banner" role="status">
          <span>{pesan}</span>
          <button type="button" onClick={() => setPesan("")} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <KartuAdmin>
        <div className="admin-alat">
          <KolomCari nilai={q} ubah={(v) => atur({ q: v })} placeholder="Cari nama, id, atau jenis…" label="Cari produk" />
          <label className="admin-pilih">
            <span>Rak</span>
            <select value={rak} onChange={(e) => atur({ rak: e.target.value })}>
              <option value="">Semua rak</option>
              {DAFTAR_RAK.map((r) => <option key={r} value={r}>{NAMA_RAK[r]}</option>)}
            </select>
          </label>
          <label className="admin-pilih">
            <span>Stok</span>
            <select value={stok} onChange={(e) => atur({ stok: e.target.value })}>
              <option value="">Semua</option>
              <option value="menipis">Menipis (≤ {ambang})</option>
              <option value="habis">Habis</option>
            </select>
          </label>
          <label className="admin-pilih">
            <span>Status</span>
            <select value={status} onChange={(e) => atur({ status: e.target.value })}>
              <option value="">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif ({jumlahNonaktif})</option>
            </select>
          </label>
          <label className="admin-pilih">
            <span>Urutkan</span>
            <select value={`${kolomUrut}-${arahUrut}`} onChange={(e) => atur({ urut: e.target.value === "urutan-naik" ? "" : e.target.value })}>
              <option value="urutan-naik">Urutan rak</option>
              <option value="nama-naik">Nama A–Z</option>
              <option value="harga-naik">Harga termurah</option>
              <option value="harga-turun">Harga termahal</option>
              <option value="stok-naik">Stok tersedikit</option>
              <option value="stok-turun">Stok terbanyak</option>
            </select>
          </label>
          {adaFilter && (
            <button type="button" className="admin-tautan" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
              Reset filter
            </button>
          )}
        </div>

        {!semua ? (
          <div className="admin-kerangka" style={{ minHeight: 320, borderRadius: 16 }} aria-busy="true" />
        ) : (
          <TabelData
            kolom={kolom}
            data={isiHalaman}
            kunciBaris={(p) => p.id}
            kelasBaris={(p) => (p.aktif ? undefined : "is-nonaktif")}
            urut={{ kolom: kolomUrut === "urutan" ? "" : kolomUrut, arah: arahUrut }}
            ubahUrut={(k) => {
              // Klik judul kolom: urut naik -> turun -> kembali ke urutan rak
              const kini = kolomUrut === k ? arahUrut : null;
              atur({ urut: kini === null ? `${k}-naik` : kini === "naik" ? `${k}-turun` : "" });
            }}
            halaman={halaman}
            totalHalaman={totalHalaman}
            totalData={hasil.length}
            perHalaman={PER_HALAMAN}
            pindahHalaman={(h) => atur({ hal: h > 1 ? String(h) : "" }, true)}
            labelAria="Daftar produk"
            kosong={
              <>
                Tidak ada produk yang cocok.{" "}
                {adaFilter && <button type="button" className="admin-tautan" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Reset filter</button>}
              </>
            }
          />
        )}
      </KartuAdmin>
    </div>
  );
}
