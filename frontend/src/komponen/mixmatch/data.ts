import { cariKatalog, semuaKatalog, type ProdukKatalog } from "../../data/katalog";

/*
  Data Mix & Match: jenis slot di papan, aturan produk yang boleh dipilih, dan "Look saya" (localStorage).
  Slot memakai kolom `jenis` yang sudah ada di katalog (nilai di seed-produk.json):
    Atasan, Pakaian (gaun, kaus, hoodie, blazer dari rak Wanita/Pria/Streetwear), Luaran, Bawahan,
    Sepatu, Aksesori, Tas.
*/

export type KunciSlot = "atasan" | "luaran" | "bawahan" | "sepatu" | "aksesori";
export type Slot = { kunci: KunciSlot; label: string; jenis: string[]; opsional?: boolean };

export const SLOT: Slot[] = [
  { kunci: "atasan", label: "Atasan", jenis: ["Atasan", "Pakaian"] },
  { kunci: "luaran", label: "Luaran", jenis: ["Luaran"], opsional: true },
  { kunci: "bawahan", label: "Bawahan", jenis: ["Bawahan"] },
  { kunci: "sepatu", label: "Sepatu", jenis: ["Sepatu"] },
  { kunci: "aksesori", label: "Aksesori", jenis: ["Aksesori", "Tas"] },
];

// Isi satu slot: produk + ukuran (null = belum dipilih)
export type IsiSlot = { id: string; ukuran: string | null };
export type IsiPapan = Partial<Record<KunciSlot, IsiSlot>>;

export type Gender = "semua" | "pria" | "wanita";

// Ukuran yang stoknya masih ada
export const ukuranTersedia = (p: ProdukKatalog) => p.ukuran.filter((u) => u.stok > 0).map((u) => u.ukuran);

// Bisa dipilih = aktif dan masih ada stok
export const bisaDipilih = (p: ProdukKatalog | undefined): p is ProdukKatalog => !!p && p.aktif && ukuranTersedia(p).length > 0;

// Saring gender: kategori pria/wanita mengikuti tab; sepatu, tas & kacamata (kategori netral) tampil di semua tab
export const cocokGender = (p: ProdukKatalog, g: Gender) => g === "semua" || p.kategori === g || (p.kategori !== "pria" && p.kategori !== "wanita");

export function produkUntukSlot(slot: Slot, g: Gender): ProdukKatalog[] {
  return semuaKatalog()
    .filter((p) => p.aktif && slot.jenis.includes(p.jenis) && cocokGender(p, g))
    .sort((a, b) => Number(bisaDipilih(b)) - Number(bisaDipilih(a)) || a.urutan - b.urutan);
}

// Slot yang tampil: Luaran hanya bila katalog punya produk luaran yang aktif
export const slotTampil = () => SLOT.filter((s) => !s.opsional || semuaKatalog().some((p) => p.aktif && s.jenis.includes(p.jenis)));

// ---------- Look saya ----------
export const KUNCI_LOOK = "look-saya";
export const MAKS_LOOK = 10;
export type LookSaya = { id: string; nama: string; dibuat: string; isi: IsiPapan };

export function bacaLookSaya(): LookSaya[] {
  try {
    const t = localStorage.getItem(KUNCI_LOOK);
    const d = t ? (JSON.parse(t) as LookSaya[]) : [];
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
}

export function tulisLookSaya(daftar: LookSaya[]) {
  localStorage.setItem(KUNCI_LOOK, JSON.stringify(daftar.slice(0, MAKS_LOOK)));
}

// Produk di look tersimpan yang sudah dihapus admin dari katalog
export const tidakAdaLagi = (isi: IsiSlot) => !cariKatalog(isi.id);
