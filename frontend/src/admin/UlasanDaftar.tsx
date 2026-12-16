import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ambilSemuaUlasan, hapusUlasan, formatRata, type Ulasan } from "../layanan/ulasanApi";
import { cariProduk } from "../data/semuaProduk";
import { normalisasi } from "../data/cari";
import { useJudul } from "../hooks/useJudul";
import { BarisBintang } from "../components/Bintang";
import KartuAdmin from "./komponen/KartuAdmin";
import KolomCari from "./komponen/KolomCari";
import KonfirmasiHapus from "./komponen/KonfirmasiHapus";
import TabelData, { type Kolom } from "./komponen/TabelData";

/*
  Ulasan (/admin/ulasan) — semua ulasan pembeli.
  Tabel: produk, pengguna, bintang, komentar, tanggal. Saring per bintang (tab), cari, urutkan, 10 baris per halaman.
  Hapus dengan konfirmasi; rata-rata di kartu produk & "Rating Tertinggi" di Beranda ikut berubah.
*/

const PER_HALAMAN = 10;
type KolomUrut = "tanggal" | "bintang" | "produk";
const formatTgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const namaProduk = (id: string) => cariProduk(id)?.nama ?? `${id} (produk dihapus)`;

export default function UlasanDaftar() {
  useJudul("Ulasan · Admin");
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const saringBintang = Number(sp.get("bintang")) || 0; // 0 = semua
  const [kolomUrut, arahUrut] = (sp.get("urut") ?? "tanggal-turun").split("-") as [KolomUrut, "naik" | "turun"];
  const hal = Math.max(1, Number(sp.get("hal")) || 1);
  const [data, setData] = useState<Ulasan[] | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [info, setInfo] = useState("");

  const muat = () => ambilSemuaUlasan().then(setData);
  useEffect(() => {
    muat();
  }, []);

  function atur(baru: Record<string, string>, tetapHalaman = false) {
    const s = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(baru)) v ? s.set(k, v) : s.delete(k);
    if (!tetapHalaman) s.delete("hal");
    setSp(s, { replace: true });
  }

  // Jumlah per bintang untuk tab saring
  const perBintang = useMemo(() => {
    const n = [0, 0, 0, 0, 0, 0];
    for (const u of data ?? []) n[u.bintang]++;
    return n;
  }, [data]);

  const hasil = useMemo(() => {
    if (!data) return [];
    const kata = normalisasi(q).split(" ").filter(Boolean);
    const daftar = data.filter(
      (u) => (!saringBintang || u.bintang === saringBintang) && kata.every((k) => normalisasi(`${namaProduk(u.produkId)} ${u.namaPengguna} ${u.komentar}`).includes(k))
    );
    const arah = arahUrut === "naik" ? 1 : -1;
    const banding: Record<KolomUrut, (a: Ulasan, b: Ulasan) => number> = {
      tanggal: (a, b) => a.tanggal.localeCompare(b.tanggal),
      bintang: (a, b) => a.bintang - b.bintang || a.tanggal.localeCompare(b.tanggal),
      produk: (a, b) => namaProduk(a.produkId).localeCompare(namaProduk(b.produkId), "id"),
    };
    return daftar.sort((a, b) => banding[kolomUrut](a, b) * arah);
  }, [data, q, saringBintang, kolomUrut, arahUrut]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halaman = Math.min(hal, totalHalaman);
  const isi = hasil.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);
  const rata = data && data.length ? data.reduce((n, u) => n + u.bintang, 0) / data.length : 0;
  const jumlahProduk = new Set((data ?? []).map((u) => u.produkId)).size;

  async function hapus() {
    if (!hapusId) return;
    setProses(true);
    await hapusUlasan(hapusId);
    await muat();
    setProses(false);
    setHapusId(null);
    setInfo("Ulasan dihapus. Rating produknya sudah dihitung ulang.");
  }
  const ulasanHapus = data?.find((u) => u.id === hapusId);

  const kolom: Kolom<Ulasan>[] = [
    {
      kunci: "produk",
      judul: "Produk",
      urut: true,
      isi: (u) => {
        const p = cariProduk(u.produkId);
        return p ? (
          <span className="admin-ulasan-produk">
            <img src={p.gambar} alt="" loading="lazy" />
            <Link to={`/produk/${p.id}`} target="_blank" rel="noopener" className="admin-tautan">{p.nama}</Link>
          </span>
        ) : (
          <span className="admin-redup">{namaProduk(u.produkId)}</span>
        );
      },
    },
    {
      kunci: "pengguna",
      judul: "Pengguna",
      isi: (u) => (
        <span className="admin-sel-stok">
          <strong>{u.namaPengguna}</strong>
          <small className="admin-redup">{u.pesananId}</small>
        </span>
      ),
    },
    { kunci: "bintang", judul: "Bintang", urut: true, isi: (u) => <BarisBintang nilai={u.bintang} ukuran={13} label={`${u.bintang} dari 5 bintang`} /> },
    { kunci: "komentar", judul: "Komentar", isi: (u) => <span className="admin-ulasan-komentar">{u.komentar}</span> },
    { kunci: "tanggal", judul: "Tanggal", urut: true, isi: (u) => <span className="admin-nowrap">{formatTgl(u.tanggal)}</span> },
    {
      kunci: "aksi",
      judul: "Aksi",
      kelas: "angka",
      isi: (u) => (
        <button type="button" className="admin-tombol admin-tombol--kecil admin-tombol--bahaya" onClick={() => setHapusId(u.id)} aria-label={`Hapus ulasan ${u.namaPengguna} untuk ${namaProduk(u.produkId)}`}>
          Hapus
        </button>
      ),
    },
  ];

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Dari pembeli</p>
          <h1 className="admin-judul">Ulasan</h1>
        </div>
        <p className="admin-catatan">Hanya pembeli dengan pesanan Selesai yang bisa mengulas. Hapus ulasan yang melanggar aturan toko.</p>
      </div>

      {info && (
        <div className="admin-banner" role="status">
          <span>{info}</span>
          <button type="button" onClick={() => setInfo("")} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <div className="admin-ringkasan-3">
        <KartuAdmin urutan={0}>
          <p className="admin-label">Semua ulasan</p>
          <p className="admin-angka">{data?.length ?? "…"}</p>
          <p className="admin-redup">untuk {jumlahProduk} produk</p>
        </KartuAdmin>
        <KartuAdmin urutan={1}>
          <p className="admin-label">Rata-rata toko</p>
          <p className="admin-angka">{data ? formatRata(rata) : "…"}</p>
          <p className="admin-redup">dari 5 bintang</p>
        </KartuAdmin>
        <KartuAdmin urutan={2}>
          <p className="admin-label">Bintang 1–2</p>
          <p className="admin-angka">{perBintang[1] + perBintang[2]}</p>
          <p className="admin-redup">layak dibaca lebih dulu</p>
        </KartuAdmin>
      </div>

      <KartuAdmin urutan={3}>
        <div className="admin-tab-status" role="tablist" aria-label="Saring per bintang">
          <button type="button" role="tab" aria-selected={!saringBintang} onClick={() => atur({ bintang: "" })}>
            Semua <span>{data?.length ?? "…"}</span>
          </button>
          {[5, 4, 3, 2, 1].map((b) => (
            <button key={b} type="button" role="tab" aria-selected={saringBintang === b} onClick={() => atur({ bintang: String(b) })}>
              {b} bintang <span>{perBintang[b]}</span>
            </button>
          ))}
        </div>
        <div className="admin-alat">
          <KolomCari nilai={q} ubah={(v) => atur({ q: v })} placeholder="Cari produk, nama, atau komentar…" label="Cari ulasan" />
        </div>
        {!data ? (
          <div className="admin-kerangka" style={{ minHeight: 240, borderRadius: 16 }} aria-busy="true" />
        ) : (
          <TabelData
            kolom={kolom}
            data={isi}
            kunciBaris={(u) => u.id}
            urut={{ kolom: kolomUrut, arah: arahUrut }}
            ubahUrut={(k) => {
              const kini = kolomUrut === k ? arahUrut : null;
              const awal = k === "produk" ? "naik" : "turun";
              const arah = kini === null ? awal : kini === "naik" ? "turun" : "naik";
              atur({ urut: `${k}-${arah}` === "tanggal-turun" ? "" : `${k}-${arah}` });
            }}
            halaman={halaman}
            totalHalaman={totalHalaman}
            totalData={hasil.length}
            perHalaman={PER_HALAMAN}
            pindahHalaman={(h) => atur({ hal: h > 1 ? String(h) : "" }, true)}
            labelAria="Daftar ulasan"
            kosong={data.length === 0 ? "Belum ada ulasan." : "Tidak ada ulasan yang cocok."}
          />
        )}
      </KartuAdmin>

      {ulasanHapus && (
        <KonfirmasiHapus judul="Hapus ulasan ini?" labelYa="Ya, hapus" proses={proses} ya={hapus} batal={() => setHapusId(null)}>
          <p>
            Ulasan <strong>{ulasanHapus.bintang} bintang</strong> dari <strong>{ulasanHapus.namaPengguna}</strong> untuk {namaProduk(ulasanHapus.produkId)} akan dihapus.
            Tindakan ini <strong>tidak bisa dibatalkan</strong>.
          </p>
        </KonfirmasiHapus>
      )}
    </div>
  );
}
