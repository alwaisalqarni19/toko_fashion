import { LABEL_BAYAR, type StatusBayar } from "../../data/pesanan";

// Lencana status bayar online (admin). "manual" (transfer, e-wallet, COD, pesanan lama) tidak ditampilkan.
// Warna memakai skala lencana status: menunggu = kuning, lunas = hijau, gagal/kedaluwarsa = merah.
const WARNA: Record<Exclude<StatusBayar, "manual">, string> = { menunggu: "diproses", lunas: "selesai", gagal: "batal", kedaluwarsa: "batal" };

export default function LencanaBayar({ status }: { status?: StatusBayar }) {
  if (!status || status === "manual") return null;
  return <span className={`admin-status admin-status--${WARNA[status]} admin-status--bayar`}>{status === "lunas" ? "Lunas" : LABEL_BAYAR[status]}</span>;
}
