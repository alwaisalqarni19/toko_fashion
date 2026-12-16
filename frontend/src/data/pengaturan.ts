/*
  Pengaturan toko yang diubah dari panel admin (/admin/pengaturan), disimpan di localStorage "admin-pengaturan".
  - ambangStok: batas "stok menipis" di admin (bawaan 5)
  Nama brand TIDAK diatur di sini: ditulis tetap di src/data/toko.ts (NAMA_TOKO), karena juga menempel di video Cerita.
  Tema terang/gelap admin disimpan terpisah ("admin-tema") oleh LayoutAdmin.
*/
export type Pengaturan = { ambangStok?: number };

export const KUNCI_PENGATURAN = "admin-pengaturan";
export const AMBANG_BAWAAN = 5;

export function bacaPengaturan(): Pengaturan {
  try {
    const t = localStorage.getItem(KUNCI_PENGATURAN);
    const p = t ? (JSON.parse(t) as Pengaturan) : {};
    return { ambangStok: p.ambangStok }; // isian lama lain (mis. nama) diabaikan
  } catch {
    return {};
  }
}

export function tulisPengaturan(p: Pengaturan) {
  localStorage.setItem(KUNCI_PENGATURAN, JSON.stringify(p));
}
