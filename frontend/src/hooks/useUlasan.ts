import { useEffect, useState } from "react";
import { EVENT_BERUBAH, KUNCI_ULASAN, muatRingkasanSemua, ringkasanSemuaProduk } from "../layanan/ulasanApi";

// Hook React untuk data ulasan (dipisah dari ulasanApi supaya layanan itu tidak bergantung pada React).

/** Angka yang naik tiap ulasan berubah (tab ini atau tab lain). Pakai sebagai dependensi useEffect. */
export function useVersiUlasan() {
  const [versi, setVersi] = useState(0);
  useEffect(() => {
    const naik = () => setVersi((v) => v + 1);
    const dariTabLain = (e: StorageEvent) => e.key === KUNCI_ULASAN && naik();
    window.addEventListener(EVENT_BERUBAH, naik);
    window.addEventListener("storage", dariTabLain);
    return () => {
      window.removeEventListener(EVENT_BERUBAH, naik);
      window.removeEventListener("storage", dariTabLain);
    };
  }, []);
  return versi;
}

/** Ringkasan semua produk untuk kartu; dimuat dari server saat dibuka, lalu ikut segar saat ada ulasan baru / dihapus. */
export function useRingkasanSemua() {
  const versi = useVersiUlasan();
  const [peta, setPeta] = useState(() => ringkasanSemuaProduk());
  useEffect(() => {
    let batal = false;
    muatRingkasanSemua().then((p) => !batal && setPeta(new Map(p))).catch(() => undefined);
    return () => {
      batal = true;
    };
  }, [versi]);
  return peta;
}
