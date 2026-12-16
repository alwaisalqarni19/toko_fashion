import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ambilPesanan, ubahStatusPesanan, statusBerikutnya, bisaDibatalkan, URUTAN_STATUS, LABEL_STATUS,
  GalatValidasi, type PesananAdmin, type StatusPesanan,
} from "../layanan/adminApi";
import { cariKatalog } from "../data/katalog";
import { urlGoogleMaps } from "../layanan/lokasiApi";
import { formatRupiah } from "../data/format";
import { useJudul } from "../hooks/useJudul";
import KartuAdmin from "./komponen/KartuAdmin";
import LencanaStatus from "./komponen/LencanaStatus";
import LencanaBayar from "./komponen/LencanaBayar";
import KonfirmasiHapus from "./komponen/KonfirmasiHapus";
import PelacakPesanan, { type StatusPelacak } from "../komponen/PelacakPesanan";

/*
  Detail pesanan admin (/admin/pesanan/:nomor).
  - Daftar barang, alamat, HP, metode, ringkasan biaya.
  - Ubah status maju satu langkah: Diproses -> Dikirim -> Selesai.
  - Batalkan (hanya dari Diproses/Dikirim) lewat jendela konfirmasi; stok tiap ukuran dikembalikan.
  - Riwayat kapan status berubah.
*/

const formatWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const LABEL_TOMBOL: Partial<Record<StatusPesanan, string>> = { dikirim: "Tandai sudah dikirim", selesai: "Tandai selesai" };
const KET_STATUS: Record<StatusPesanan, string> = {
  diproses: "Pesanan masuk dan sedang disiapkan.",
  dikirim: "Paket sudah diserahkan ke kurir.",
  selesai: "Pesanan sudah diterima pembeli.",
  batal: "Pesanan dibatalkan. Stok sudah dikembalikan.",
};
// Status admin (huruf kecil) -> status ilustrasi pelacak
const KE_PELACAK: Record<StatusPesanan, StatusPelacak> = { diproses: "Diproses", dikirim: "Dikirim", selesai: "Selesai", batal: "Dibatalkan" };

export default function PesananDetail() {
  const { nomor = "" } = useParams();
  useJudul(`${nomor} · Admin`);
  const [p, setP] = useState<PesananAdmin | null | undefined>(undefined);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState<{ teks: string; galat?: boolean } | null>(null);
  const [konfirmasiBatal, setKonfirmasiBatal] = useState(false);

  useEffect(() => {
    ambilPesanan(nomor).then(setP);
  }, [nomor]);

  async function ubah(status: StatusPesanan) {
    setProses(true);
    try {
      const baru = await ubahStatusPesanan(nomor, status);
      setP(baru);
      setPesan({
        teks:
          status === "batal"
            ? `Pesanan ${nomor} dibatalkan. Stok ${baru.items.reduce((n, i) => n + i.jumlah, 0)} barang sudah dikembalikan.`
            : `Status diubah menjadi ${LABEL_STATUS[status]}.`,
      });
    } catch (e) {
      setPesan({ teks: e instanceof GalatValidasi ? e.message : "Gagal mengubah status. Coba lagi.", galat: true });
    } finally {
      setProses(false);
      setKonfirmasiBatal(false);
    }
  }

  if (p === undefined) return <div className="admin-halaman"><div className="admin-kartu admin-kerangka" aria-busy="true" /></div>;
  if (p === null) {
    return (
      <div className="admin-halaman">
        <h1 className="admin-judul">Pesanan tidak ditemukan</h1>
        <KartuAdmin>
          <p className="admin-redup">Tidak ada pesanan dengan nomor "{nomor}".</p>
          <Link to="/admin/pesanan" className="admin-tombol admin-tombol--aksen" style={{ marginTop: 16 }}>Kembali ke daftar pesanan</Link>
        </KartuAdmin>
      </div>
    );
  }

  const berikut = statusBerikutnya(p.status);
  // Pembayaran online belum masuk: pesanan belum boleh dikirim
  const tungguBayar = p.status_bayar === "menunggu";
  const jumlahBarang = p.items.reduce((n, i) => n + i.jumlah, 0);
  const subtotal = p.items.reduce((n, i) => n + i.harga * i.jumlah, 0);
  const langkahKe = p.status === "batal" ? -1 : URUTAN_STATUS.indexOf(p.status);
  // Riwayat: pesanan lama tanpa riwayat dianggap mulai "diproses" pada tanggal pesan
  const riwayat = p.riwayat?.length ? p.riwayat : [{ status: "diproses" as const, waktu: p.tanggal }];
  // Saat batal, paket berhenti di stasiun terakhir sebelum dibatalkan
  const sebelumBatal = [...riwayat].reverse().find((r) => r.status !== "batal")?.status;

  return (
    <div className="admin-halaman">
      <div className="admin-halaman__kepala">
        <div>
          <Link to="/admin/pesanan" className="admin-kembali">← Daftar pesanan</Link>
          <h1 className="admin-judul">{p.nomor}</h1>
          <p className="admin-redup">
            {formatWaktu(p.tanggal)} · {p.email ? "pembeli dengan akun" : "pembeli tamu"}
          </p>
        </div>
        <div className="admin-lencana-baris">
          <LencanaStatus status={p.status} />
          <LencanaBayar status={p.status_bayar} />
        </div>
      </div>

      {pesan && (
        <div className={"admin-banner" + (pesan.galat ? " admin-banner--galat" : "")} role="status">
          <span>{pesan.teks}</span>
          <button type="button" onClick={() => setPesan(null)} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <div className="admin-form__grid">
        <div className="admin-form__utama">
          {/* ---------- Status ---------- */}
          <KartuAdmin judul="Status pesanan" urutan={0}>
            {/* Ilustrasi konveyor: tetap terpasang, hanya prop status yang berubah saat tombol ditekan */}
            <div className="admin-pelacak">
              <PelacakPesanan
                status={KE_PELACAK[p.status]}
                nomor={p.nomor}
                ringkas
                berhentiDi={sebelumBatal === "dikirim" ? "Dikirim" : "Diproses"}
              />
            </div>
            <ol className={"admin-langkah-status" + (p.status === "batal" ? " is-batal" : "")} aria-label="Tahap pesanan">
              {URUTAN_STATUS.map((s, i) => (
                <li key={s} className={i < langkahKe ? "is-lewat" : i === langkahKe ? "is-kini" : ""} aria-current={i === langkahKe ? "step" : undefined}>
                  <span className="admin-langkah-status__titik">{i < langkahKe ? "✓" : i + 1}</span>
                  <span>{LABEL_STATUS[s]}</span>
                </li>
              ))}
            </ol>
            <p className="admin-bantuan">{KET_STATUS[p.status]}</p>
            {(berikut || bisaDibatalkan(p.status)) && (
              <div className="admin-aksi-status">
                {berikut && (
                  <button
                    type="button"
                    className="admin-tombol admin-tombol--aksen"
                    disabled={proses || (berikut === "dikirim" && tungguBayar)}
                    aria-describedby={berikut === "dikirim" && tungguBayar ? "ket-tunggu-bayar" : undefined}
                    onClick={() => ubah(berikut)}
                  >
                    {proses ? "Menyimpan…" : LABEL_TOMBOL[berikut]}
                  </button>
                )}
                {bisaDibatalkan(p.status) && (
                  <button type="button" className="admin-tombol admin-tombol--bahaya" disabled={proses} onClick={() => setKonfirmasiBatal(true)}>
                    Batalkan pesanan
                  </button>
                )}
              </div>
            )}
            {tungguBayar && berikut === "dikirim" && (
              <p className="admin-bantuan" id="ket-tunggu-bayar">Menunggu pembayaran: pembeli belum menyelesaikan pembayaran online, jadi pesanan belum bisa dikirim.</p>
            )}
          </KartuAdmin>

          {/* ---------- Barang ---------- */}
          <KartuAdmin judul="Barang" sub={<span className="admin-redup">{jumlahBarang} barang</span>} urutan={1}>
            <ul className="admin-daftar">
              {p.items.map((i) => {
                const masihAda = !!cariKatalog(i.id);
                return (
                  <li key={i.id + i.ukuran} className="admin-daftar__baris admin-barang">
                    <span className="admin-daftar__foto"><img src={i.gambar} alt="" loading="lazy" /></span>
                    <span className="admin-daftar__teks">
                      {masihAda ? <Link to={`/admin/produk/${encodeURIComponent(i.id)}`}>{i.nama}</Link> : <strong>{i.nama}</strong>}
                      <small>Ukuran {i.ukuran} · {i.jumlah} × {formatRupiah(i.harga)}{masihAda ? "" : " · produk sudah dihapus"}</small>
                    </span>
                    <span className="admin-daftar__kanan"><strong>{formatRupiah(i.harga * i.jumlah)}</strong></span>
                  </li>
                );
              })}
            </ul>
            <dl className="admin-biaya">
              <div><dt>Subtotal</dt><dd>{formatRupiah(subtotal)}</dd></div>
              <div><dt>Ongkir</dt><dd>Gratis</dd></div>
              <div className="admin-biaya__total"><dt>Total</dt><dd className={p.status === "batal" ? "admin-coret" : undefined}>{formatRupiah(p.total)}</dd></div>
            </dl>
          </KartuAdmin>
        </div>

        <div className="admin-form__samping">
          {/* ---------- Pemesan ---------- */}
          <KartuAdmin judul="Pemesan & pengiriman" urutan={2}>
            <dl className="admin-info">
              <div><dt>Nama</dt><dd>{p.nama}</dd></div>
              <div><dt>Akun</dt><dd>{p.email ?? "Tamu (tanpa akun)"}</dd></div>
              <div><dt>No. HP</dt><dd>{p.hp && p.hp !== "-" ? <a href={`tel:${p.hp}`} className="admin-tautan">{p.hp}</a> : "—"}</dd></div>
              <div>
                <dt>Alamat</dt>
                <dd>
                  {p.alamat}
                  {p.lat != null && p.lng != null && (
                    <>
                      {" "}
                      <a href={urlGoogleMaps(p.lat, p.lng)} target="_blank" rel="noopener noreferrer" className="admin-tautan">Lihat titik di Maps ↗</a>
                    </>
                  )}
                </dd>
              </div>
              <div><dt>Pembayaran</dt><dd>{p.metode} <LencanaBayar status={p.status_bayar} /></dd></div>
            </dl>
          </KartuAdmin>

          {/* ---------- Riwayat ---------- */}
          <KartuAdmin judul="Riwayat status" urutan={3}>
            <ol className="admin-riwayat">
              {[...riwayat].reverse().map((r, i) => (
                <li key={r.waktu + r.status} className={i === 0 ? "is-terbaru" : ""}>
                  <LencanaStatus status={r.status} />
                  <time dateTime={r.waktu}>{formatWaktu(r.waktu)}</time>
                </li>
              ))}
            </ol>
          </KartuAdmin>
        </div>
      </div>

      {konfirmasiBatal && (
        <KonfirmasiHapus
          judul={`Batalkan pesanan ${p.nomor}?`}
          labelYa="Ya, batalkan"
          proses={proses}
          ya={() => ubah("batal")}
          batal={() => setKonfirmasiBatal(false)}
        >
          <p>Pesanan atas nama <strong>{p.nama}</strong> akan dibatalkan dan tidak bisa diaktifkan lagi. Stok berikut dikembalikan:</p>
          <ul className="admin-kembali-stok">
            {p.items.map((i) => (
              <li key={i.id + i.ukuran}>{i.nama} <span>({i.ukuran})</span> <strong>+{i.jumlah}</strong></li>
            ))}
          </ul>
        </KonfirmasiHapus>
      )}
    </div>
  );
}
