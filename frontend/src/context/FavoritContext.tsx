import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { cariProduk } from "../data/semuaProduk";
import { useAkun } from "./AkunContext";
import { panggil } from "../layanan/api";

/*
  FavoritContext — wishlist sederhana: daftar id produk yang ditandai hati.
  Tamu: disimpan di localStorage ("favorit") di browser ini.
  Sudah masuk akun: favorit disinkronkan ke database (POST /api/favorit/sinkron, lalu POST/DELETE /api/favorit/:id),
  jadi daftar yang sama muncul di browser atau perangkat lain.
*/

type IsiFavorit = {
  ids: string[]; // terbaru di depan
  adaDi: (id: string) => boolean;
  saklar: (id: string) => void; // tambah kalau belum ada, buang kalau sudah ada
};

const KUNCI = "favorit";

function bacaTersimpan(): string[] {
  try {
    const t = localStorage.getItem(KUNCI);
    const ids: string[] = t ? JSON.parse(t) : [];
    return ids.filter((id) => cariProduk(id)); // buang produk yang sudah tidak ada di katalog
  } catch {
    return [];
  }
}

const FavoritContext = createContext<IsiFavorit | null>(null);

export function FavoritProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(bacaTersimpan);
  const { pengguna } = useAkun();
  const idAkun = pengguna?.id;

  // Setelah masuk: gabungkan favorit tamu ke akun, lalu pakai daftar dari server
  useEffect(() => {
    if (!idAkun) return;
    let batal = false;
    panggil<{ data: string[] }>("/api/favorit/sinkron", { method: "POST", body: { ids } })
      .then((r) => !batal && setIds(r.data.filter((id) => cariProduk(id))))
      .catch(() => undefined); // gagal: tetap pakai daftar lokal
    return () => {
      batal = true;
    };
    // hanya saat akun berganti; "ids" dipakai sekali sebagai kiriman awal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAkun]);

  useEffect(() => {
    try {
      localStorage.setItem(KUNCI, JSON.stringify(ids));
    } catch {
      // diabaikan: wishlist tetap jalan selama halaman terbuka
    }
  }, [ids]);

  const adaDi = (id: string) => ids.includes(id);
  const saklar = (id: string) => {
    const hapus = ids.includes(id);
    setIds((lama) => (lama.includes(id) ? lama.filter((x) => x !== id) : [id, ...lama]));
    if (idAkun) {
      panggil(`/api/favorit/${encodeURIComponent(id)}`, { method: hapus ? "DELETE" : "POST" }).catch(() => undefined);
    }
  };

  return <FavoritContext.Provider value={{ ids, adaDi, saklar }}>{children}</FavoritContext.Provider>;
}

export function useFavorit() {
  const isi = useContext(FavoritContext);
  if (!isi) throw new Error("useFavorit harus dipakai di dalam <FavoritProvider>");
  return isi;
}
