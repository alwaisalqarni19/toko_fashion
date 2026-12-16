// Format angka menjadi Rupiah, contoh: 360000 -> "Rp360.000"
const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(angka: number): string {
  return rupiah.format(angka);
}

// Harga singkat untuk label kecil, contoh: 1290000 -> "1,29jt", 990000 -> "990rb"
export function hargaRingkas(angka: number): string {
  if (angka >= 1000000) {
    return (angka / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "jt";
  }
  return Math.round(angka / 1000) + "rb";
}
