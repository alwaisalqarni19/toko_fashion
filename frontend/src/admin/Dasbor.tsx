import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ambilDasbor, PILIHAN_RENTANG, type Dasbor as DataDasbor, type Rentang } from "../layanan/adminApi";
import { formatRupiah, hargaRingkas } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import GrafikArea from "./komponen/GrafikArea";
import GrafikBatang from "./komponen/GrafikBatang";
import LencanaStatus from "./komponen/LencanaStatus";

/*
  Dasbor admin (/admin). Susunan layar lebar mengikuti referensi:
    [ Penjualan (grafik area, 2 kolom) ] [ Omzet bulan ini (kartu sorotan) ]
    [ Perlu perhatian ] [ Pesanan per bulan (batang) ] [ Pesanan terbaru ]
    [ Produk terlaris (selebar halaman) ]
  Data dari layanan/adminApi.ts (pesanan asli dari Backend).
*/

const ringkas = (n: number) => (n === 0 ? "0" : "Rp" + hargaRingkas(n));
const tanggalPendek = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const KETERANGAN_RATA: Record<Rentang, string> = { "7h": "per hari", "30h": "per hari", "3b": "per minggu", "1t": "per bulan" };

// Chip persen naik/turun
function Persen({ nilai, banding }: { nilai: number | null; banding: string }) {
  if (nilai === null) return <span className="admin-persen">belum ada pembanding</span>;
  const naik = nilai >= 0;
  return (
    <span className={"admin-persen " + (naik ? "is-naik" : "is-turun")} title={`dibanding ${banding}`}>
      {naik ? "↑" : "↓"} {Math.abs(nilai).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%
    </span>
  );
}

export default function Dasbor() {
  useJudul("Dasbor · Admin");
  const [rentang, setRentang] = useState<Rentang>("30h");
  const [data, setData] = useState<DataDasbor | null>(null);

  useEffect(() => {
    let batal = false;
    ambilDasbor(rentang).then((d) => !batal && setData(d));
    return () => {
      batal = true;
    };
  }, [rentang]);

  // Titik grafik area (keterangan lengkap untuk gelembung tooltip)
  const titik = useMemo(
    () =>
      data?.penjualan.titik.map((t) => ({
        label: t.label,
        nilai: t.nilai,
        keterangan: rentang === "1t" ? t.label : rentang === "3b" ? `Minggu mulai ${t.label}` : t.label,
      })) ?? [],
    [data, rentang]
  );

  if (!data) {
    return (
      <div className="admin-halaman">
        <h1 className="admin-judul">Dasbor</h1>
        <div className="admin-dasbor admin-dasbor--muat" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="admin-kartu admin-kerangka" />)}
        </div>
      </div>
    );
  }

  const { penjualan, perhatian } = data;
  const rata = penjualan.titik.length ? penjualan.total / penjualan.titik.length : 0;
  const bulanBerjalan = data.pesananPerBulan.findIndex((b) => b.berjalan);
  const total6Bulan = data.pesananPerBulan.reduce((n, b) => n + b.jumlah, 0);

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <p className="admin-label">Ringkasan toko</p>
          <h1 className="admin-judul">Dasbor</h1>
        </div>
      </div>

      <div className="admin-dasbor">
        {/* 1. Penjualan */}
        <KartuAdmin
          className="dasbor__penjualan"
          urutan={0}
          judul="Penjualan"
          sub={
            <>
              <span className="admin-angka">{formatRupiah(penjualan.total)}</span>
              <Persen nilai={penjualan.persen} banding="periode sebelumnya" />
            </>
          }
          aksi={
            <div className="admin-segmen" role="radiogroup" aria-label="Rentang waktu">
              {PILIHAN_RENTANG.map((r) => (
                <button key={r.kunci} type="button" role="radio" aria-checked={rentang === r.kunci} onClick={() => setRentang(r.kunci)}>
                  {r.label}
                </button>
              ))}
            </div>
          }
        >
          <GrafikArea
            titik={titik}
            format={formatRupiah}
            formatSumbu={ringkas}
            labelAria={`Grafik omzet ${PILIHAN_RENTANG.find((r) => r.kunci === rentang)!.label} terakhir`}
          />
          <div className="dasbor__kaki">
            <span>Rata-rata {KETERANGAN_RATA[rentang]} <strong>{formatRupiah(Math.round(rata))}</strong></span>
            <span className="dasbor__legenda"><i /> Omzet (tanpa pesanan batal)</span>
          </div>
        </KartuAdmin>

        {/* 2. Omzet bulan ini (kartu sorotan) */}
        <KartuAdmin className="dasbor__omzet" sorot urutan={1} judul="Omzet bulan ini">
          <div className="dasbor__omzet-isi">
            <p className="dasbor__omzet-angka">{formatRupiah(data.omzetBulanIni)}</p>
            <div className="dasbor__omzet-info">
              <Persen nilai={data.persenOmzet} banding="tanggal yang sama bulan lalu" />
              <span>{data.pesananBulanIni} pesanan sejak tanggal 1</span>
            </div>
          </div>
          <div className="dasbor__omzet-aksi">
            <Link to="/admin/pesanan" className="admin-tombol admin-tombol--terang">Lihat pesanan</Link>
            <Link to="/admin/produk/baru" className="admin-tombol admin-tombol--aksen">+ Tambah produk</Link>
          </div>
        </KartuAdmin>

        {/* 3. Perlu perhatian */}
        <KartuAdmin className="dasbor__perhatian" urutan={2} judul="Perlu perhatian">
          <ul className="dasbor__perhatian-daftar">
            <li>
              <span className="admin-angka admin-angka--kecil">{perhatian.belumDiproses}</span>
              <span>pesanan belum diproses</span>
            </li>
            <li>
              <span className="admin-angka admin-angka--kecil">{perhatian.ukuranMenipis}</span>
              <span>ukuran stoknya menipis (≤ {perhatian.ambang})</span>
            </li>
            <li>
              <span className="admin-angka admin-angka--kecil">{perhatian.produkHabis}</span>
              <span>produk habis di semua ukuran</span>
            </li>
            <li>
              <span className="admin-angka admin-angka--kecil">{perhatian.pesanBelumDibaca}</span>
              <span><Link to="/admin/pesan?f=belum" className="admin-tautan-halus">pesan kontak belum dibaca</Link></span>
            </li>
          </ul>
          <Link to="/admin/produk?stok=menipis" className="admin-tombol admin-tombol--penuh">Kelola stok</Link>
        </KartuAdmin>

        {/* 4. Pesanan per bulan */}
        <KartuAdmin
          className="dasbor__bulanan"
          urutan={3}
          judul="Pesanan per bulan"
          sub={<><span className="admin-angka">{total6Bulan}</span><span className="admin-redup">pesanan, 6 bulan terakhir</span></>}
        >
          <GrafikBatang
            data={data.pesananPerBulan.map((b) => ({ label: b.label, nilai: b.jumlah }))}
            sorotAwal={bulanBerjalan}
            format={(n) => String(n)}
            labelAria="Grafik jumlah pesanan per bulan, enam bulan terakhir"
          />
        </KartuAdmin>

        {/* 5. Pesanan terbaru */}
        <KartuAdmin
          className="dasbor__terbaru"
          urutan={4}
          judul="Pesanan terbaru"
          aksi={<Link to="/admin/pesanan" className="admin-tautan">Lihat semua</Link>}
        >
          <ul className="admin-daftar">
            {data.pesananTerbaru.map((p) => (
              <li key={p.nomor}>
                <Link to={`/admin/pesanan/${p.nomor}`} className="admin-daftar__baris">
                  <span className="admin-daftar__foto"><img src={p.items[0]?.gambar} alt="" loading="lazy" /></span>
                  <span className="admin-daftar__teks">
                    <strong>{p.nama}</strong>
                    <small>{p.nomor} · {tanggalPendek(p.tanggal)}</small>
                  </span>
                  <span className="admin-daftar__kanan">
                    <strong>{ringkas(p.total)}</strong>
                    <LencanaStatus status={p.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </KartuAdmin>

        {/* 6. Produk terlaris */}
        <KartuAdmin className="dasbor__terlaris" urutan={5} judul="Produk terlaris" sub={<span className="admin-redup">5 teratas menurut jumlah terjual (tanpa pesanan batal)</span>}>
          <ol className="dasbor__terlaris-daftar">
            {data.terlaris.map((t, i) => (
              <li key={t.produk.id}>
                <span className="dasbor__peringkat">{i + 1}</span>
                <span className="admin-daftar__foto"><img src={t.produk.gambar} alt="" loading="lazy" /></span>
                <span className="admin-daftar__teks">
                  <Link to={`/produk/${t.produk.id}`} target="_blank" rel="noopener">{t.produk.nama}</Link>
                  <small>{t.terjual} terjual · {ringkas(t.omzet)}</small>
                </span>
              </li>
            ))}
          </ol>
        </KartuAdmin>
      </div>
    </div>
  );
}
