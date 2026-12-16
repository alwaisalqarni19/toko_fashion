import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAkun } from "../context/AkunContext";
import { pesananMilik, statusPesanan, statusBayar, formatTanggal } from "../data/pesanan";
import { LencanaBayar, bukaPembayaran, gantiPembayaran } from "../komponen/bayar/KotakBayar";
import { sinkronBayar } from "../layanan/pembayaranApi";
import { muatPesananSaya, batalkanPesananSaya } from "../layanan/pesananApi";
import { urlGambar } from "../data/katalog";
import { urlGoogleMaps } from "../layanan/lokasiApi";
import { formatRupiah } from "../data/format";
import PelacakPesanan, { keStatusPelacak } from "../komponen/PelacakPesanan";
import { useJudul } from "../hooks/useJudul";
import "./Halaman.css";
import "./Akun.css";

/*
  Pesanan Saya (/pesanan-saya) — riwayat pesanan akun yang sedang masuk.
  Belum masuk -> diarahkan ke /masuk, lalu kembali ke sini setelah berhasil.
  Tiap pesanan: nomor, tanggal, barang, status, total; klik untuk melihat rinciannya.
  Ilustrasi konveyor (PelacakPesanan) baru dipasang saat rincian pertama kali dibuka.
*/
// Sisa detik batas batal (0 bila tidak ada / sudah lewat) dan tampilan mm:ss
const sisaBatal = (batas: string | undefined, kini: number) => (batas ? Math.max(0, Math.ceil((new Date(batas).getTime() - kini) / 1000)) : 0);
const hitungMundur = (detik: number) => `${String(Math.floor(detik / 60)).padStart(2, "0")}:${String(detik % 60).padStart(2, "0")}`;

export default function PesananSaya() {
  useJudul("Pesanan saya");
  const { pengguna, keluar } = useAkun();
  // Nomor pesanan yang rinciannya pernah dibuka (pelacak hanya dipasang untuk yang ini)
  const [pernahDibuka, setPernahDibuka] = useState<Set<string>>(() => new Set());
  // Naik setiap kali status bayar berubah, supaya daftar dibaca ulang
  const [, setVersi] = useState(0);
  const segarkan = () => setVersi((v) => v + 1);

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");
  // Pembatalan oleh pembeli: tanya dulu sekali sebelum benar-benar dibatalkan
  const [tanyaBatal, setTanyaBatal] = useState<string | null>(null);
  const [membatalkan, setMembatalkan] = useState(false);
  // Jam berdetak tiap detik selama ada pesanan lunas yang masih bisa dibatalkan (hitung mundur 15 menit)
  const [kini, setKini] = useState(() => Date.now());
  const adaHitungMundur = pesananMilik(pengguna?.email ?? "").some((p) => p.batas_batal && new Date(p.batas_batal).getTime() > kini);
  useEffect(() => {
    if (!adaHitungMundur) return;
    const t = window.setInterval(() => setKini(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [adaHitungMundur]);
  async function batalkan(nomor: string) {
    setMembatalkan(true);
    setGalat("");
    try {
      await batalkanPesananSaya(nomor);
    } catch (e) {
      setGalat((e as Error).message);
    } finally {
      setMembatalkan(false);
      setTanyaBatal(null);
      segarkan();
    }
  }

  // Tarik pesanan dari server; yang online & masih menunggu dicek ulang (kedaluwarsa = dibatalkan otomatis)
  useEffect(() => {
    if (!pengguna) return;
    let batal = false;
    muatPesananSaya()
      .then(async (semua) => {
        const menunggu = semua.filter((p) => statusBayar(p) === "menunggu");
        if (menunggu.length) await Promise.all(menunggu.map((p) => sinkronBayar(p.nomor).catch(() => undefined)));
      })
      .catch((e: Error) => !batal && setGalat(e.message))
      .finally(() => {
        if (!batal) {
          setMemuat(false);
          segarkan();
        }
      });
    return () => {
      batal = true;
    };
  }, [pengguna]);

  if (!pengguna) return <Navigate to="/masuk?ke=/pesanan-saya" replace />;

  const daftar = pesananMilik(pengguna.email);
  const kelasStatus = (s: string) => `status status--${s.toLowerCase()}`;

  return (
    <main className="halaman">
      <div className="halaman__isi">
        <div className="saya__kepala">
          <div>
            <p className="halaman__label">Akun · {pengguna.email}</p>
            <h1 className="halaman__judul">Pesanan saya</h1>
            <p className="halaman__script">halo, {pengguna.nama.split(" ")[0]}!</p>
          </div>
          <button type="button" className="tombol-garis saya__keluar" onClick={keluar}>Keluar</button>
        </div>

        {galat && <p className="form__info" role="alert">{galat}</p>}
        {memuat ? (
          <p className="kartu kosong" role="status">Memuat pesananmu…</p>
        ) : daftar.length === 0 ? (
          <div className="kartu kosong">
            <p>Belum ada pesanan. Pesanan yang kamu buat saat sudah masuk akan muncul di sini.</p>
            <Link to="/koleksi" className="tombol-pink">Mulai belanja</Link>
          </div>
        ) : (
          <ul className="pesanan-daftar">
            {daftar.map((p) => {
              const status = statusPesanan(p);
              const bayar = statusBayar(p);
              // Saat batal, paket berhenti di stasiun terakhir sebelum dibatalkan
              const sebelumBatal = [...(p.riwayat ?? [])].reverse().find((r) => r.status !== "batal")?.status;
              const jumlahBarang = p.items.reduce((n, i) => n + i.jumlah, 0);
              return (
                <li key={p.nomor}>
                  {/* <details>: klik baris untuk membuka rincian, tanpa JavaScript tambahan */}
                  <details
                    className="kartu pesanan-kartu"
                    onToggle={(e) => {
                      if (e.currentTarget.open && !pernahDibuka.has(p.nomor)) setPernahDibuka((lama) => new Set(lama).add(p.nomor));
                    }}
                  >
                    <summary>
                      <span className="pesanan-kartu__nomor">
                        {p.nomor}
                        <span className="pesanan-kartu__tanggal">{formatTanggal(p.tanggal)}</span>
                      </span>
                      <span className="pesanan-kartu__barang">
                        {p.items.slice(0, 3).map((i) => <img key={i.id + i.ukuran} src={urlGambar(i.gambar)} alt="" />)}
                        <span>{jumlahBarang} barang</span>
                      </span>
                      <span className={kelasStatus(status)}>{status}</span>
                      <span className="pesanan-kartu__total">{formatRupiah(p.total)}</span>
                      <span className="pesanan-kartu__panah" aria-hidden="true">
                        <svg viewBox="0 0 12 8" width="11" height="8"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </span>
                    </summary>
                    <div className="pesanan-kartu__isi">
                      {pernahDibuka.has(p.nomor) && (
                        <PelacakPesanan
                          status={keStatusPelacak(status)}
                          nomor={p.nomor}
                          berhentiDi={sebelumBatal === "dikirim" ? "Dikirim" : "Diproses"}
                        />
                      )}
                      {bayar === "menunggu" && pernahDibuka.has(p.nomor) && (
                        <p className="pesanan-kartu__ket-bayar">Menunggu pembayaran, paket belum bisa diproses lebih lanjut.</p>
                      )}
                      {bayar !== "manual" && (
                        <div className="pesanan-kartu__bayar">
                          <span>Pembayaran</span>
                          <LencanaBayar status={bayar} />
                          {bayar === "menunggu" && (
                            <>
                              <button type="button" className="tombol-pink" onClick={() => bukaPembayaran(p.nomor, segarkan, setGalat)}>
                                Bayar sekarang
                              </button>
                              <button type="button" className="tombol-garis" onClick={() => gantiPembayaran(p.nomor, segarkan, setGalat)}>
                                Pilih metode bayar lain
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      {status === "Diproses" && (bayar !== "lunas" || sisaBatal(p.batas_batal, kini) > 0) && (
                        <div className="pesanan-kartu__bayar">
                          {tanyaBatal === p.nomor ? (
                            <>
                              <span>{bayar === "lunas" ? "Yakin batalkan? Stok dikembalikan, dana dikembalikan oleh toko." : "Yakin batalkan pesanan ini? Stok dikembalikan."}</span>
                              <button type="button" className="tombol-pink" disabled={membatalkan} onClick={() => batalkan(p.nomor)}>
                                {membatalkan ? "Membatalkan…" : "Ya, batalkan"}
                              </button>
                              <button type="button" className="tombol-garis" disabled={membatalkan} onClick={() => setTanyaBatal(null)}>Tidak</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="tombol-garis" onClick={() => setTanyaBatal(p.nomor)}>Batalkan pesanan</button>
                              {bayar === "lunas" && <small>Bisa dibatalkan {hitungMundur(sisaBatal(p.batas_batal, kini))} lagi</small>}
                            </>
                          )}
                        </div>
                      )}
                      <div className="pesanan-kartu__info">
                        <p><span>Penerima</span>{p.nama}</p>
                        <p><span>Pembayaran</span>{p.metode}</p>
                        <p style={{ gridColumn: "1 / -1" }}>
                          <span>Alamat</span>{p.alamat}
                          {p.lat != null && p.lng != null && (
                            <>
                              {" "}
                              <a href={urlGoogleMaps(p.lat, p.lng)} target="_blank" rel="noopener noreferrer">Lihat titik di Maps ↗</a>
                            </>
                          )}
                        </p>
                      </div>
                      <ul className="mini">
                        {p.items.map((i) => (
                          <li key={i.id + i.ukuran}>
                            <img src={urlGambar(i.gambar)} alt="" />
                            <span>
                              <Link to={`/produk/${i.id}`}>{i.nama}</Link>
                              <small>Ukuran {i.ukuran} · {i.jumlah} ×</small>
                            </span>
                            <span>{formatRupiah(i.harga * i.jumlah)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="ringkasan__total"><span>Total</span><strong>{formatRupiah(p.total)}</strong></div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        <p className="akun__catatan">Status pesanan diperbarui oleh toko.</p>
      </div>
    </main>
  );
}
