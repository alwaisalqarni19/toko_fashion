import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ambilPesananAdmin, LABEL_STATUS, type PesananAdmin, type StatusPesanan } from "../layanan/adminApi";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import KolomCari from "./komponen/KolomCari";
import LencanaStatus from "./komponen/LencanaStatus";
import LencanaBayar from "./komponen/LencanaBayar";
import TabelData, { type Kolom } from "./komponen/TabelData";

/*
  Daftar pesanan admin (/admin/pesanan).
  Tabel: nomor, tanggal, nama, total, metode, status. Tab status (dengan jumlah), cari nomor/nama,
  rentang tanggal (plus pilihan cepat), urutkan, 10 baris per halaman.
  Semua pilihan di alamat halaman (?status=&q=&dari=&sampai=&urut=&hal=), jadi lonceng di bilah atas
  bisa langsung membuka /admin/pesanan?status=diproses.
*/

const PER_HALAMAN = 10;
const TAB: (StatusPesanan | "")[] = ["", "diproses", "dikirim", "selesai", "batal"];
type KolomUrut = "tanggal" | "nama" | "total";

// "YYYY-MM-DD" untuk input tanggal (waktu lokal)
const keTanggal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hariLalu = (n: number) => keTanggal(new Date(Date.now() - n * 24 * 60 * 60 * 1000));
const formatWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function PesananDaftar() {
  useJudul("Pesanan · Admin");
  const [sp, setSp] = useSearchParams();
  const status = (sp.get("status") ?? "") as StatusPesanan | "";
  const q = sp.get("q") ?? "";
  const dari = sp.get("dari") ?? "";
  const sampai = sp.get("sampai") ?? "";
  const [kolomUrut, arahUrut] = (sp.get("urut") ?? "tanggal-turun").split("-") as [KolomUrut, "naik" | "turun"];
  const hal = Math.max(1, Number(sp.get("hal")) || 1);
  const [hasil, setHasil] = useState<Awaited<ReturnType<typeof ambilPesananAdmin>> | null>(null);

  function atur(baru: Record<string, string>, tetapHalaman = false) {
    const s = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(baru)) v ? s.set(k, v) : s.delete(k);
    if (!tetapHalaman) s.delete("hal");
    setSp(s, { replace: true });
  }

  useEffect(() => {
    let batal = false;
    ambilPesananAdmin({ status, q, dari, sampai }).then((h) => !batal && setHasil(h));
    return () => {
      batal = true;
    };
  }, [status, q, dari, sampai]);

  const urut = useMemo(() => {
    if (!hasil) return [];
    const arah = arahUrut === "naik" ? 1 : -1;
    const banding: Record<KolomUrut, (a: PesananAdmin, b: PesananAdmin) => number> = {
      tanggal: (a, b) => a.tanggal.localeCompare(b.tanggal),
      nama: (a, b) => a.nama.localeCompare(b.nama, "id"),
      total: (a, b) => a.total - b.total,
    };
    return [...hasil.data].sort((a, b) => banding[kolomUrut](a, b) * arah);
  }, [hasil, kolomUrut, arahUrut]);

  const totalHalaman = Math.max(1, Math.ceil(urut.length / PER_HALAMAN));
  const halaman = Math.min(hal, totalHalaman);
  const isi = urut.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);
  const totalNilai = urut.filter((p) => p.status !== "batal").reduce((n, p) => n + p.total, 0);
  const adaFilter = q || dari || sampai || status;

  const kolom: Kolom<PesananAdmin>[] = [
    {
      kunci: "nomor",
      judul: "Nomor",
      isi: (p) => (
        <span className="admin-sel-produk">
          <Link to={`/admin/pesanan/${p.nomor}`}>{p.nomor}</Link>
          <small>{p.email ? "akun" : "tamu"}</small>
        </span>
      ),
    },
    { kunci: "tanggal", judul: "Tanggal", urut: true, isi: (p) => <span className="admin-nowrap">{formatWaktu(p.tanggal)}</span> },
    {
      kunci: "nama",
      judul: "Nama",
      urut: true,
      isi: (p) => (
        <span className="admin-sel-produk">
          <strong>{p.nama}</strong>
          <small>{p.items.reduce((n, i) => n + i.jumlah, 0)} barang</small>
        </span>
      ),
    },
    { kunci: "total", judul: "Total", urut: true, kelas: "angka", isi: (p) => <span className={p.status === "batal" ? "admin-coret" : undefined}>{formatRupiah(p.total)}</span> },
    { kunci: "metode", judul: "Metode", isi: (p) => <span className="admin-nowrap">{p.metode}</span> },
    {
      kunci: "status",
      judul: "Status",
      isi: (p) => (
        <span className="admin-lencana-baris">
          <LencanaStatus status={p.status} />
          <LencanaBayar status={p.status_bayar} />
        </span>
      ),
    },
    { kunci: "aksi", judul: "", kelas: "angka", isi: (p) => <Link to={`/admin/pesanan/${p.nomor}`} className="admin-tautan">Detail</Link> },
  ];

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Penjualan</p>
          <h1 className="admin-judul">Pesanan</h1>
        </div>
      </div>

      <KartuAdmin>
        {/* Tab status dengan jumlah */}
        <div className="admin-tab-status" role="tablist" aria-label="Saring status">
          {TAB.map((t) => (
            <button key={t || "semua"} type="button" role="tab" aria-selected={status === t} onClick={() => atur({ status: t })}>
              {t ? LABEL_STATUS[t] : "Semua"}
              <span>{hasil ? hasil.jumlahPerStatus[t || "semua"] : "…"}</span>
            </button>
          ))}
        </div>

        <div className="admin-alat">
          <KolomCari nilai={q} ubah={(v) => atur({ q: v })} placeholder="Cari nomor (NT-…) atau nama pemesan…" label="Cari pesanan" />
          <label className="admin-pilih">
            <span>Dari</span>
            <input type="date" value={dari} max={sampai || undefined} onChange={(e) => atur({ dari: e.target.value })} />
          </label>
          <label className="admin-pilih">
            <span>Sampai</span>
            <input type="date" value={sampai} min={dari || undefined} onChange={(e) => atur({ sampai: e.target.value })} />
          </label>
          <div className="admin-cepat" aria-label="Rentang cepat">
            <button type="button" onClick={() => atur({ dari: hariLalu(0), sampai: hariLalu(0) })}>Hari ini</button>
            <button type="button" onClick={() => atur({ dari: hariLalu(6), sampai: hariLalu(0) })}>7 hari</button>
            <button type="button" onClick={() => atur({ dari: hariLalu(29), sampai: hariLalu(0) })}>30 hari</button>
          </div>
          {adaFilter && (
            <button type="button" className="admin-tautan" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Reset filter</button>
          )}
        </div>

        {hasil && (
          <p className="admin-ringkas">
            <strong>{urut.length}</strong> pesanan · nilai {formatRupiah(totalNilai)} <span className="admin-redup">(tanpa yang batal)</span>
          </p>
        )}

        {!hasil ? (
          <div className="admin-kerangka" style={{ minHeight: 320, borderRadius: 16 }} aria-busy="true" />
        ) : (
          <TabelData
            kolom={kolom}
            data={isi}
            kunciBaris={(p) => p.nomor}
            kelasBaris={(p) => (p.status === "batal" ? "is-nonaktif" : undefined)}
            urut={{ kolom: kolomUrut, arah: arahUrut }}
            ubahUrut={(k) => {
              const kini = kolomUrut === k ? arahUrut : null;
              // Klik pertama: tanggal terbaru dulu / nama A–Z / total terkecil; klik lagi membalik
              const awal = k === "tanggal" ? "turun" : "naik";
              const arah = kini === null ? awal : kini === "naik" ? "turun" : "naik";
              atur({ urut: `${k}-${arah}` === "tanggal-turun" ? "" : `${k}-${arah}` });
            }}
            halaman={halaman}
            totalHalaman={totalHalaman}
            totalData={urut.length}
            perHalaman={PER_HALAMAN}
            pindahHalaman={(h) => atur({ hal: h > 1 ? String(h) : "" }, true)}
            labelAria="Daftar pesanan"
            kosong={<>Tidak ada pesanan yang cocok.{adaFilter && <> <button type="button" className="admin-tautan" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Reset filter</button></>}</>}
          />
        )}
      </KartuAdmin>
    </div>
  );
}
