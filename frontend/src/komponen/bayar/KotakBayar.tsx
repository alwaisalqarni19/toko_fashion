import { LABEL_BAYAR, type StatusBayar } from "../../data/pesanan";
import { buatPembayaran, gantiMetodePembayaran, bayarSnap, sinkronBayar } from "../../layanan/pembayaranApi";
import "./KotakBayar.css";

/*
  Kotak & lencana status pembayaran online, dipakai di "Pesanan berhasil" dan "Pesanan saya".
  bukaPembayaran(): minta token (token lama dipakai lagi bila masih menunggu), buka jendela,
  lalu baca status terbaru lewat sinkronBayar() apa pun hasil callback-nya.
*/
export async function bukaPembayaran(nomor: string, setelah: (s: StatusBayar) => void, onGalat?: (pesan: string) => void) {
  try {
    const { snapToken } = await buatPembayaran(nomor);
    const baca = () => sinkronBayar(nomor).then(setelah).catch(() => undefined);
    await bayarSnap(snapToken, { onSuccess: baca, onPending: baca, onError: baca, onClose: baca });
  } catch (e) {
    onGalat?.((e as Error).message);
  }
}

/** Pilih metode bayar lain: transaksi lama dibatalkan, jendela Midtrans terbuka dengan pilihan metode dari awal. */
export async function gantiPembayaran(nomor: string, setelah: (s: StatusBayar) => void, onGalat?: (pesan: string) => void) {
  try {
    const { snapToken } = await gantiMetodePembayaran(nomor);
    const baca = () => sinkronBayar(nomor).then(setelah).catch(() => undefined);
    await bayarSnap(snapToken, { onSuccess: baca, onPending: baca, onError: baca, onClose: baca });
  } catch (e) {
    onGalat?.((e as Error).message);
  }
}

export function LencanaBayar({ status }: { status: StatusBayar }) {
  if (status === "manual") return null;
  return <span className={`lencana-bayar lencana-bayar--${status}`}>{LABEL_BAYAR[status]}</span>;
}

type Props = { status: StatusBayar; onBayar: () => void; onGantiMetode?: () => void; onBatal?: () => void };

export default function KotakBayar({ status, onBayar, onGantiMetode, onBatal }: Props) {
  if (status === "manual") return null;
  return (
    <div className={`kotak-bayar kotak-bayar--${status}`} role="status">
      {status === "menunggu" && (
        <>
          <div>
            <p className="kotak-bayar__judul">Menunggu pembayaran</p>
            <p className="kotak-bayar__teks">Selesaikan pembayaran supaya pesananmu bisa kami kirim. Batasnya 24 jam sejak pesanan dibuat.</p>
          </div>
          <div className="kotak-bayar__aksi">
            <button type="button" className="tombol-pink" onClick={onBayar}>Bayar sekarang</button>
            {onGantiMetode && <button type="button" className="tombol-garis" onClick={onGantiMetode}>Pilih metode bayar lain</button>}
            {onBatal && <button type="button" className="tombol-garis" onClick={onBatal}>Batalkan pesanan</button>}
          </div>
        </>
      )}
      {status === "lunas" && (
        <div>
          <p className="kotak-bayar__judul">Pembayaran diterima</p>
          <p className="kotak-bayar__teks">Makasih! Pesananmu sedang kami siapkan.</p>
        </div>
      )}
      {(status === "gagal" || status === "kedaluwarsa") && (
        <div>
          <p className="kotak-bayar__judul">{status === "gagal" ? "Pembayaran gagal" : "Waktu pembayaran habis"}</p>
          <p className="kotak-bayar__teks">Pesanan ini dibatalkan dan stoknya sudah dikembalikan. Kamu bisa pesan lagi kapan saja.</p>
        </div>
      )}
    </div>
  );
}
