import type { StatusPesanan } from "../../layanan/adminApi";

// Lencana status pesanan: Diproses (kuning), Dikirim (biru), Selesai (hijau), Batal (merah)
const LABEL: Record<StatusPesanan, string> = { diproses: "Diproses", dikirim: "Dikirim", selesai: "Selesai", batal: "Batal" };

export default function LencanaStatus({ status }: { status: StatusPesanan }) {
  return <span className={`admin-status admin-status--${status}`}>{LABEL[status]}</span>;
}
