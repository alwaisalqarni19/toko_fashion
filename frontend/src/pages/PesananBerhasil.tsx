import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { formatRupiah } from "../data/format";
import type { DataPesanan } from "./Checkout";
import { useJudul } from "../hooks/useJudul";
import Logo from "../components/Logo";
import PelacakPesanan, { keStatusPelacak } from "../komponen/PelacakPesanan";
import { bacaPesananCheckout, statusPesanan, statusBayar } from "../data/pesanan";
import KotakBayar, { bukaPembayaran, gantiPembayaran } from "../komponen/bayar/KotakBayar";
import { sinkronBayar } from "../layanan/pembayaranApi";
import { batalkanPesananSaya } from "../layanan/pesananApi";
import "./Halaman.css";

// Halaman "Pesanan Berhasil". Data pesanan dikirim dari Checkout lewat state navigasi (tidak disimpan di server).
export default function PesananBerhasil() {
  useJudul("Pesanan berhasil");
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const pesanan = lokasi.state as DataPesanan | null;
  // Naik setiap kali status bayar berubah, supaya data pesanan dibaca ulang
  const [, setVersi] = useState(0);
  const segarkan = () => setVersi((v) => v + 1);
  // Status dari data pesanan yang tersimpan (pesanan baru = "Diproses")
  const tersimpan = pesanan ? bacaPesananCheckout().find((p) => p.nomor === pesanan.nomor) : undefined;
  const status = tersimpan ? keStatusPelacak(statusPesanan(tersimpan)) : "Diproses";
  const bayar = tersimpan ? statusBayar(tersimpan) : "manual";
  const sudahBuka = useRef(false);

  // Pembeli membatalkan sendiri selagi pembayaran masih menunggu: tanya dulu, lalu server membatalkan
  // pesanan, menutup transaksi Midtrans yang menggantung, dan mengembalikan stok.
  const [tanyaBatal, setTanyaBatal] = useState(false);
  const [membatalkan, setMembatalkan] = useState(false);
  const [dibatalkan, setDibatalkan] = useState(false);
  const [galatBatal, setGalatBatal] = useState("");
  async function batalkan() {
    if (!pesanan) return;
    setMembatalkan(true);
    setGalatBatal("");
    try {
      await batalkanPesananSaya(pesanan.nomor);
      setDibatalkan(true);
      segarkan();
    } catch (e) {
      setGalatBatal((e as Error).message);
    } finally {
      setMembatalkan(false);
      setTanyaBatal(false);
    }
  }

  // Pembayaran online: cek status (kedaluwarsa?) lalu buka jendela sekali, tepat setelah Checkout
  useEffect(() => {
    if (!pesanan || bayar === "manual") return;
    sinkronBayar(pesanan.nomor).then(segarkan);
    if (pesanan.bayarOnline && !sudahBuka.current) {
      sudahBuka.current = true;
      // Hapus penanda supaya muat ulang halaman tidak membuka jendela lagi
      navigasi(lokasi.pathname, { replace: true, state: { ...pesanan, bayarOnline: false } });
      bukaPembayaran(pesanan.nomor, segarkan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="halaman">
      <div className="halaman__isi berhasil">
        <Logo jenis="utama" warna="mocha" className="halaman__logo" />
        <div className="berhasil__centang" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 12.5l5 5L19.5 7" /></svg>
        </div>
        <h1 className="halaman__judul">Pesanan berhasil!</h1>

        {pesanan ? (
          <>
            <p className="halaman__script">Makasih, {pesanan.nama.split(" ")[0]}!</p>
            <p className="halaman__label">Nomor pesanan</p>
            <span className="berhasil__nomor">{pesanan.nomor}</span>

            {/* Ilustrasi status: paket di konveyor */}
            <PelacakPesanan status={status} nomor={pesanan.nomor} />
            {dibatalkan ? (
              <div className="kotak-bayar kotak-bayar--gagal" role="status">
                <div>
                  <p className="kotak-bayar__judul">Pesanan dibatalkan</p>
                  <p className="kotak-bayar__teks">Stok sudah dikembalikan. Kamu bisa pesan lagi kapan saja.</p>
                </div>
              </div>
            ) : (
              <>
                <KotakBayar
                  status={bayar}
                  onBayar={() => bukaPembayaran(pesanan.nomor, segarkan)}
                  onGantiMetode={() => gantiPembayaran(pesanan.nomor, segarkan)}
                  onBatal={() => setTanyaBatal(true)}
                />
                {bayar === "menunggu" && tanyaBatal && (
                  <div className="kotak-bayar kotak-bayar--menunggu" role="alertdialog" aria-label="Konfirmasi pembatalan">
                    <div>
                      <p className="kotak-bayar__judul">Batalkan pesanan ini?</p>
                      <p className="kotak-bayar__teks">Stok dikembalikan dan transaksi pembayarannya ditutup.</p>
                    </div>
                    <div className="kotak-bayar__aksi">
                      <button type="button" className="tombol-pink" disabled={membatalkan} onClick={batalkan}>
                        {membatalkan ? "Membatalkan…" : "Ya, batalkan"}
                      </button>
                      <button type="button" className="tombol-garis" disabled={membatalkan} onClick={() => setTanyaBatal(false)}>Tidak</button>
                    </div>
                  </div>
                )}
                {galatBatal && <p className="form__info" role="alert">{galatBatal}</p>}
              </>
            )}

            <div className="kartu ringkasan">
              <p className="halaman__label">Yang kamu pesan</p>
              <ul className="mini">
                {pesanan.items.map((i) => (
                  <li key={i.id + i.ukuran}>
                    <img src={i.gambar} alt="" />
                    <span>{i.nama}<small>Ukuran {i.ukuran} · {i.jumlah} ×</small></span>
                    <span>{formatRupiah(i.harga * i.jumlah)}</span>
                  </li>
                ))}
              </ul>
              <div className="ringkasan__baris"><span>Metode pembayaran</span><span>{pesanan.metode}</span></div>
              <div className="ringkasan__total"><span>Total</span><strong>{formatRupiah(pesanan.total)}</strong></div>
            </div>
          </>
        ) : (
          <p className="halaman__script">Pesananmu sudah kami terima.</p>
        )}

        <div className="berhasil__aksi">
          {/* Pesanan tersimpan di akun -> tawarkan lihat riwayat */}
          {pesanan?.tersimpan && <Link to="/pesanan-saya" className="tombol-garis">Lihat pesanan saya</Link>}
          <Link to="/" className="tombol-pink">Kembali ke Beranda</Link>
          <Link to="/koleksi" className="tombol-garis">Belanja lagi</Link>
        </div>
      </div>
    </main>
  );
}
