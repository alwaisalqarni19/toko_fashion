import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ambilPelanggan, ambilRingkasanTamu, type Pelanggan as DataPelanggan } from "../layanan/adminApi";
import { formatRupiah } from "../data/format";
import { normalisasi } from "../data/cari";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import KolomCari from "./komponen/KolomCari";
import TabelData, { type Kolom } from "./komponen/TabelData";

/*
  Pelanggan (/admin/pelanggan) — HANYA BACA.
  Nama, email, tanggal daftar, jumlah pesanan, total belanja (tanpa pesanan batal), pesanan terakhir.
  Cari nama/email, urutkan, 10 baris per halaman. Data akun rahasia (hash kata sandi) tidak pernah ditampilkan.
*/

const PER_HALAMAN = 10;
type KolomUrut = "nama" | "dibuat" | "jumlah" | "total";
const formatTgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default function Pelanggan() {
  useJudul("Pelanggan · Admin");
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const [kolomUrut, arahUrut] = (sp.get("urut") ?? "dibuat-turun").split("-") as [KolomUrut, "naik" | "turun"];
  const hal = Math.max(1, Number(sp.get("hal")) || 1);
  const [data, setData] = useState<DataPelanggan[] | null>(null);
  const [tamu, setTamu] = useState<{ jumlahPesanan: number; totalBelanja: number } | null>(null);

  useEffect(() => {
    ambilPelanggan().then(setData);
    ambilRingkasanTamu().then(setTamu);
  }, []);

  function atur(baru: Record<string, string>, tetapHalaman = false) {
    const s = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(baru)) v ? s.set(k, v) : s.delete(k);
    if (!tetapHalaman) s.delete("hal");
    setSp(s, { replace: true });
  }

  const hasil = useMemo(() => {
    if (!data) return [];
    const kata = normalisasi(q).split(" ").filter(Boolean);
    const daftar = data.filter((p) => kata.every((k) => normalisasi(`${p.nama} ${p.email}`).includes(k)));
    const arah = arahUrut === "naik" ? 1 : -1;
    const banding: Record<KolomUrut, (a: DataPelanggan, b: DataPelanggan) => number> = {
      nama: (a, b) => a.nama.localeCompare(b.nama, "id"),
      dibuat: (a, b) => a.dibuat.localeCompare(b.dibuat),
      jumlah: (a, b) => a.jumlahPesanan - b.jumlahPesanan,
      total: (a, b) => a.totalBelanja - b.totalBelanja,
    };
    return daftar.sort((a, b) => banding[kolomUrut](a, b) * arah);
  }, [data, q, kolomUrut, arahUrut]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halaman = Math.min(hal, totalHalaman);
  const isi = hasil.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);
  const totalSemua = (data ?? []).reduce((n, p) => n + p.totalBelanja, 0);
  const pernahBelanja = (data ?? []).filter((p) => p.jumlahPesanan > 0).length;

  const kolom: Kolom<DataPelanggan>[] = [
    {
      kunci: "nama",
      judul: "Nama",
      urut: true,
      isi: (p) => (
        <span className="admin-pelanggan">
          <span className="admin-pelanggan__inisial" aria-hidden="true">{p.nama.trim().charAt(0).toUpperCase()}</span>
          <strong>{p.nama}</strong>
        </span>
      ),
    },
    { kunci: "email", judul: "Email", isi: (p) => <a href={`mailto:${p.email}`} className="admin-tautan-halus">{p.email}</a> },
    { kunci: "dibuat", judul: "Tanggal daftar", urut: true, isi: (p) => <span className="admin-nowrap">{formatTgl(p.dibuat)}</span> },
    {
      kunci: "jumlah",
      judul: "Pesanan",
      urut: true,
      kelas: "angka",
      isi: (p) =>
        p.jumlahPesanan > 0 ? (
          <span className="admin-sel-stok">
            <Link to={`/admin/pesanan?q=${encodeURIComponent(p.nama)}`} className="admin-tautan">{p.jumlahPesanan} pesanan</Link>
            {p.pesananTerakhir && <small className="admin-redup">terakhir {formatTgl(p.pesananTerakhir)}</small>}
          </span>
        ) : (
          <span className="admin-redup">Belum ada</span>
        ),
    },
    { kunci: "total", judul: "Total belanja", urut: true, kelas: "angka", isi: (p) => <strong>{formatRupiah(p.totalBelanja)}</strong> },
  ];

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Akun pembeli</p>
          <h1 className="admin-judul">Pelanggan</h1>
        </div>
        <p className="admin-catatan">Hanya baca. Akun dibuat sendiri oleh pembeli lewat halaman Daftar.</p>
      </div>

      {/* Ringkasan kecil */}
      <div className="admin-ringkasan-3">
        <KartuAdmin urutan={0}>
          <p className="admin-label">Akun pembeli</p>
          <p className="admin-angka">{data?.length ?? "…"}</p>
          <p className="admin-redup">{pernahBelanja} pernah belanja</p>
        </KartuAdmin>
        <KartuAdmin urutan={1}>
          <p className="admin-label">Total belanja akun</p>
          <p className="admin-angka">{formatRupiah(totalSemua)}</p>
          <p className="admin-redup">tanpa pesanan batal</p>
        </KartuAdmin>
        <KartuAdmin urutan={2}>
          <p className="admin-label">Pembeli tamu</p>
          <p className="admin-angka">{tamu?.jumlahPesanan ?? "…"}</p>
          <p className="admin-redup">pesanan tanpa akun · {formatRupiah(tamu?.totalBelanja ?? 0)}</p>
        </KartuAdmin>
      </div>

      <KartuAdmin urutan={3}>
        <div className="admin-alat">
          <KolomCari nilai={q} ubah={(v) => atur({ q: v })} placeholder="Cari nama atau email…" label="Cari pelanggan" />
        </div>
        {!data ? (
          <div className="admin-kerangka" style={{ minHeight: 240, borderRadius: 16 }} aria-busy="true" />
        ) : (
          <TabelData
            kolom={kolom}
            data={isi}
            kunciBaris={(p) => p.email}
            urut={{ kolom: kolomUrut, arah: arahUrut }}
            ubahUrut={(k) => {
              const kini = kolomUrut === k ? arahUrut : null;
              const awal = k === "nama" ? "naik" : "turun";
              const arah = kini === null ? awal : kini === "naik" ? "turun" : "naik";
              atur({ urut: `${k}-${arah}` === "dibuat-turun" ? "" : `${k}-${arah}` });
            }}
            halaman={halaman}
            totalHalaman={totalHalaman}
            totalData={hasil.length}
            perHalaman={PER_HALAMAN}
            pindahHalaman={(h) => atur({ hal: h > 1 ? String(h) : "" }, true)}
            labelAria="Daftar pelanggan"
            kosong={
              data.length === 0
                ? "Belum ada akun pembeli. Akun muncul di sini setelah pembeli mendaftar lewat halaman Daftar."
                : "Tidak ada pelanggan yang cocok."
            }
          />
        )}
      </KartuAdmin>
    </div>
  );
}
