// Semua produk yang DIJUAL di toko, dibaca dari katalog bersama (data/katalog.ts).
// Produk nonaktif tidak ikut. Admin mengubah katalog -> daftar ini ikut berubah.
import type { Produk } from "./produk";
import { semuaKatalog, stokTotal, urlGambar, URUTAN_UKURAN, type ProdukKatalog } from "./katalog";

// Ubah bentuk katalog -> bentuk Produk yang dipakai halaman toko (ukuran = daftar nama ukuran, gambar = URL)
function keProduk(k: ProdukKatalog): Produk {
  return {
    id: k.id,
    nama: k.nama,
    kategori: k.kategori,
    rak: k.rak,
    jenis: k.jenis,
    harga: k.harga,
    gambar: urlGambar(k.gambar),
    ukuran: [...k.ukuran]
      .sort((a, b) => URUTAN_UKURAN.indexOf(a.ukuran) - URUTAN_UKURAN.indexOf(b.ukuran))
      .map((u) => u.ukuran),
    deskripsi: k.deskripsi,
  };
}

// Hasil diingat selama katalog belum berubah (katalog baru = array baru)
let sumber: ProdukKatalog[] | null = null;
let hasil: Produk[] = [];

/** Produk aktif, urut menurut `urutan`. */
export function semuaProduk(): Produk[] {
  const k = semuaKatalog();
  if (k !== sumber) {
    sumber = k;
    hasil = k.filter((p) => p.aktif).sort((a, b) => a.urutan - b.urutan).map(keProduk);
  }
  return hasil;
}

export function cariProduk(id: string | undefined): Produk | undefined {
  return semuaProduk().find((p) => p.id === id);
}

// Nama kategori untuk ditampilkan
export const NAMA_KATEGORI: Record<Produk["kategori"], string> = {
  wanita: "Wanita",
  pria: "Pria",
  sepatu: "Sepatu",
  tas: "Tas",
  kacamata: "Kacamata",
};

// "Mungkin kamu suka": produk lain dari kategori yang sama.
// Nama kembar tidak diulang, yang masih ada stok didahulukan, lalu yang harganya paling dekat.
export function produkTerkait(p: Produk, jumlah = 4): Produk[] {
  const terlihat = new Set([p.nama.toLowerCase()]);
  return semuaProduk()
    .filter((x) => x.kategori === p.kategori && x.id !== p.id)
    .sort(
      (a, b) =>
        Number(stokTotal(a) === 0) - Number(stokTotal(b) === 0) ||
        Math.abs(a.harga - p.harga) - Math.abs(b.harga - p.harga)
    )
    .filter((x) => {
      const kunci = x.nama.toLowerCase();
      if (terlihat.has(kunci)) return false;
      terlihat.add(kunci);
      return true;
    })
    .slice(0, jumlah);
}
