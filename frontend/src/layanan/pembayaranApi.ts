import { panggil, GalatApi } from "./api";
import { simpanPesanan, bacaPesananCheckout, type StatusBayar } from "../data/pesanan";

/*
  pembayaranApi — pembayaran online lewat Midtrans Snap (Sandbox dulu).
    buatPembayaran(nomor)      POST /api/pembayaran        server memanggil Midtrans, balas { snapToken, clientKey, snapUrl }
    bayarSnap(token, callback) window.snap.pay(...)        jendela pembayaran resmi Midtrans
    sinkronBayar(nomor)        GET  /api/pembayaran/:nomor status dari server (webhook Midtrans -> database)

  Front end TIDAK mempercayai callback Snap: setelah jendela ditutup, status selalu dibaca ulang dari server.
  Hanya Client Key yang sampai ke browser (dan itu memang publik). Server Key hanya ada di Backend.
*/

export type CallbackSnap = {
  onSuccess?: (hasil: HasilSnap) => void;
  onPending?: (hasil: HasilSnap) => void;
  onError?: (hasil: HasilSnap) => void;
  onClose?: () => void;
};
export type HasilSnap = { order_id: string; transaction_status: string; payment_type?: string };

type SnapGlobal = { pay: (token: string, cb: CallbackSnap) => void };
declare global {
  interface Window {
    snap?: SnapGlobal;
  }
}

let infoSnap: { clientKey: string; snapUrl: string } | null = null;
let memuatSnap: Promise<void> | null = null;

// Muat snap.js sekali (alamat & client key dari server, jadi tidak perlu variabel .env di front end)
function muatSkripSnap(): Promise<void> {
  if (window.snap) return Promise.resolve();
  if (memuatSnap) return memuatSnap;
  if (!infoSnap) return Promise.reject(new GalatApi("Pembayaran belum siap. Coba lagi, ya."));
  const { clientKey, snapUrl } = infoSnap;
  memuatSnap = new Promise<void>((selesai, gagal) => {
    const el = document.createElement("script");
    el.src = snapUrl;
    el.async = true;
    el.setAttribute("data-client-key", clientKey);
    el.onload = () => selesai();
    el.onerror = () => {
      memuatSnap = null;
      gagal(new GalatApi("Jendela pembayaran gagal dimuat. Periksa koneksimu, lalu coba lagi."));
    };
    document.head.appendChild(el);
  });
  return memuatSnap;
}

/** Minta token pembayaran untuk satu pesanan (token yang sama dipakai lagi selama masih menunggu). */
export async function buatPembayaran(nomor: string): Promise<{ snapToken: string }> {
  const r = await panggil<{ snapToken: string; clientKey: string; snapUrl: string }>("/api/pembayaran", { method: "POST", body: { nomor } });
  infoSnap = { clientKey: r.clientKey, snapUrl: r.snapUrl };
  return { snapToken: r.snapToken };
}

/** Pilih metode bayar lain (selagi masih menunggu): server membuat token baru, lalu jendela Snap dibuka dari awal. */
export async function gantiMetodePembayaran(nomor: string): Promise<{ snapToken: string }> {
  const r = await panggil<{ snapToken: string; clientKey: string; snapUrl: string }>(`/api/pembayaran/${encodeURIComponent(nomor)}/ganti-metode`, { method: "POST" });
  infoSnap = { clientKey: r.clientKey, snapUrl: r.snapUrl };
  return { snapToken: r.snapToken };
}

/** Buka jendela pembayaran Midtrans. Callback hanya pemicu; status resmi dibaca lewat sinkronBayar(). */
export async function bayarSnap(snapToken: string, callback: CallbackSnap = {}) {
  try {
    await muatSkripSnap();
    window.snap!.pay(snapToken, callback);
  } catch (e) {
    callback.onError?.({ order_id: "", transaction_status: (e as Error).message });
  }
}

/** Baca status bayar terbaru dari server; cache pesanan ikut diperbarui. */
export async function sinkronBayar(nomor: string): Promise<StatusBayar> {
  const r = await panggil<{ status_bayar: StatusBayar; status: "diproses" | "dikirim" | "selesai" | "batal" }>(`/api/pembayaran/${encodeURIComponent(nomor)}`);
  const lama = bacaPesananCheckout().find((p) => p.nomor === nomor);
  if (lama) simpanPesanan({ ...lama, status_bayar: r.status_bayar, status: r.status });
  return r.status_bayar;
}
