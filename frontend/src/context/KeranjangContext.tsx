import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cariProduk } from "../data/semuaProduk";
import { stokUkuran } from "../data/produk";

/*
  KeranjangContext — menyimpan isi keranjang untuk seluruh aplikasi.
  Isi keranjang disimpan juga di localStorage supaya tidak hilang saat halaman dimuat ulang.
  Satu baris keranjang = satu produk dengan satu ukuran.
  Jumlah per baris tidak pernah melebihi stok ukuran itu (stokUkuran di data/produk.ts).
  Kalau permintaan dipotong/ditolak karena stok, `pemberitahuan` diisi dan ditampilkan oleh <Pemberitahuan />.
*/

export type ItemKeranjang = {
  id: string; // id produk
  nama: string;
  harga: number;
  gambar: string;
  ukuran: string;
  jumlah: number;
};

export type Pemberitahuan = { teks: string; kunci: number } | null;

type IsiContext = {
  items: ItemKeranjang[];
  jumlahBarang: number; // total semua jumlah, untuk angka di navbar
  // Mengembalikan jumlah yang benar-benar masuk (0 = ditolak karena stok)
  tambah: (item: Omit<ItemKeranjang, "jumlah">, jumlah?: number) => number;
  sisaStok: (id: string, ukuran: string) => number; // stok dikurangi yang sudah di keranjang
  pemberitahuan: Pemberitahuan;
  tutupPemberitahuan: () => void;
  ubahJumlah: (id: string, ukuran: string, selisih: number) => void; // +1 / -1; sampai 0 = terhapus
  hapus: (id: string, ukuran: string) => void;
  kosongkan: () => void; // dipakai setelah pesanan dibuat
};

const KUNCI = "keranjang"; // nama kunci di localStorage

// Baca keranjang tersimpan; kalau gagal (mode privat, data rusak) mulai kosong
function bacaTersimpan(): ItemKeranjang[] {
  try {
    const teks = localStorage.getItem(KUNCI);
    const items: ItemKeranjang[] = teks ? JSON.parse(teks) : [];
    // Alamat foto bisa berubah setelah build ulang; ambil foto terbaru dari katalog.
    // Barang yang sudah tidak ada di katalog dibuang supaya tidak tampil tanpa foto.
    // Jumlah juga dipotong sesuai stok (data lama bisa melebihi stok).
    return items
      .filter((i) => cariProduk(i.id))
      .map((i) => {
        const p = cariProduk(i.id)!; // nama, harga, foto terbaru dari katalog (bisa diubah admin)
        return { ...i, nama: p.nama, harga: p.harga, gambar: p.gambar, jumlah: Math.min(i.jumlah, stokUkuran(i.id, i.ukuran)) };
      })
      .filter((i) => i.jumlah > 0);
  } catch {
    return [];
  }
}

const KeranjangContext = createContext<IsiContext | null>(null);

export function KeranjangProvider({ children }: { children: ReactNode }) {
  const [items, setItemsState] = useState<ItemKeranjang[]>(bacaTersimpan);
  const [pemberitahuan, setPemberitahuan] = useState<Pemberitahuan>(null);

  // Salinan isi terbaru di ref, supaya cek stok tetap benar walau tombol ditekan beruntun
  const itemsRef = useRef(items);
  function setItems(ubah: (lama: ItemKeranjang[]) => ItemKeranjang[]) {
    itemsRef.current = ubah(itemsRef.current);
    setItemsState(itemsRef.current);
  }
  const beritahu = (teks: string) => setPemberitahuan({ teks, kunci: Date.now() });
  const tutupPemberitahuan = useCallback(() => setPemberitahuan(null), []);

  // Simpan setiap kali isi keranjang berubah
  useEffect(() => {
    try {
      localStorage.setItem(KUNCI, JSON.stringify(items));
    } catch {
      // localStorage tidak tersedia: keranjang tetap jalan, hanya tidak tersimpan
    }
  }, [items]);

  const sama = (i: ItemKeranjang, id: string, ukuran: string) => i.id === id && i.ukuran === ukuran;

  const sisaStok = (id: string, ukuran: string) =>
    stokUkuran(id, ukuran) - (itemsRef.current.find((i) => sama(i, id, ukuran))?.jumlah ?? 0);

  function tambah(masuk: Omit<ItemKeranjang, "jumlah">, jumlahMinta = 1): number {
    // Nama, harga, foto selalu dari katalog (section Beranda punya data tampilan sendiri)
    const katalog = cariProduk(masuk.id);
    if (!katalog) {
      beritahu(`Maaf, ${masuk.nama} sedang tidak dijual.`);
      return 0;
    }
    const baru = { ...masuk, nama: katalog.nama, harga: katalog.harga, gambar: katalog.gambar };
    const stok = stokUkuran(baru.id, baru.ukuran);
    const jumlah = Math.max(0, Math.min(jumlahMinta, sisaStok(baru.id, baru.ukuran)));
    if (jumlah < jumlahMinta) {
      const nama = `${baru.nama} (${baru.ukuran})`;
      if (stok === 0) beritahu(`Maaf, ${nama} sedang habis.`);
      else if (jumlah === 0) beritahu(`Stok ${nama} tinggal ${stok}, semuanya sudah di keranjangmu.`);
      else beritahu(`Stok ${nama} tinggal ${stok}, jadi hanya ${jumlah} yang ditambahkan.`);
    }
    if (jumlah === 0) return 0;
    setItems((lama) => {
      // Produk + ukuran yang sama digabung, jumlahnya ditambah
      const ada = lama.find((i) => sama(i, baru.id, baru.ukuran));
      if (ada) {
        return lama.map((i) => (i === ada ? { ...i, jumlah: i.jumlah + jumlah } : i));
      }
      return [{ ...baru, jumlah }, ...lama]; // barang terbaru di atas
    });
    return jumlah;
  }

  function ubahJumlah(id: string, ukuran: string, selisih: number) {
    if (selisih > 0 && sisaStok(id, ukuran) < selisih) {
      const i = itemsRef.current.find((x) => sama(x, id, ukuran));
      beritahu(`Stok ${i ? `${i.nama} (${ukuran})` : "ukuran ini"} tinggal ${stokUkuran(id, ukuran)}.`);
      return;
    }
    setItems((lama) =>
      lama
        .map((i) => (sama(i, id, ukuran) ? { ...i, jumlah: i.jumlah + selisih } : i))
        .filter((i) => i.jumlah > 0)
    );
  }

  function hapus(id: string, ukuran: string) {
    setItems((lama) => lama.filter((i) => !sama(i, id, ukuran)));
  }

  function kosongkan() {
    setItems(() => []);
  }

  const jumlahBarang = items.reduce((total, i) => total + i.jumlah, 0);

  return (
    <KeranjangContext.Provider
      value={{ items, jumlahBarang, tambah, sisaStok, pemberitahuan, tutupPemberitahuan, ubahJumlah, hapus, kosongkan }}
    >
      {children}
    </KeranjangContext.Provider>
  );
}

// Hook untuk memakai keranjang di komponen mana pun
export function useKeranjang() {
  const isi = useContext(KeranjangContext);
  if (!isi) throw new Error("useKeranjang harus dipakai di dalam <KeranjangProvider>");
  return isi;
}
