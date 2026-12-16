import { panggil } from "../layanan/api";
import seed from "./seed-produk.json";
import { LOOK_HERO, type BajuLook, type LookHero } from "./lookHero";
import { LOOK_PRIA, PRODUK_PRIA, type LookPria, type ProdukPria } from "./lookPria";
import { cariKatalog, urlGambar, URUTAN_UKURAN } from "./katalog";

/*
  look.ts — isi 3 produk tiap look (Hero 9 look, Intro Pria 6 look), bisa diatur admin.
  - Pemakaian pertama: dari seed-produk.json ("look"), disimpan di localStorage "katalog-look".
  - Yang diatur admin hanya PRODUK & URUTANNYA. Foto model dan posisi titik (1, 2, 3) di badan model
    tetap milik tampilan (lookHero.ts / lookPria.ts), sesuai catatan tim: data tampilan tetap di front end.
  - lookHeroTerapan() / lookPriaTerapan() menghasilkan data dengan bentuk yang SAMA seperti sebelumnya,
    jadi animasi Hero & Intro Pria tidak perlu diubah.
  Nanti diganti GET /look?jenis=hero|pria (kontrak-api.md).
*/

export type JenisLook = "hero" | "pria";
export type LookTersimpan = { jenis: JenisLook; urutan: number; nama: string; foto: string; produk: string[] };

const KUNCI = "katalog-look";

function dariSeed(): LookTersimpan[] {
  return (seed.look as LookTersimpan[]).map((l) => ({ ...l, produk: [...l.produk] }));
}

export function bacaLook(): LookTersimpan[] {
  try {
    const t = localStorage.getItem(KUNCI);
    if (t) return JSON.parse(t);
  } catch {
    return dariSeed();
  }
  const awal = dariSeed();
  tulisLook(awal);
  return awal;
}

export function tulisLook(daftar: LookTersimpan[]) {
  localStorage.setItem(KUNCI, JSON.stringify(daftar)); // galat penyimpanan ditangani pemanggil (adminApi)
}

/** Isi bawaan sebuah look (dari seed), untuk tombol "Kembalikan bawaan". */
export function lookBawaan(jenis: JenisLook, urutan: number): string[] {
  return dariSeed().find((l) => l.jenis === jenis && l.urutan === urutan)?.produk ?? [];
}

const urutkanUkuran = (u: string[]) => [...u].sort((a, b) => URUTAN_UKURAN.indexOf(a) - URUTAN_UKURAN.indexOf(b));

// Produk katalog yang aktif (look tidak menampilkan produk nonaktif / terhapus)
function produkAktif(id: string) {
  const k = cariKatalog(id);
  return k && k.aktif ? k : null;
}

/** LOOK_HERO dengan isi produk dari pengaturan admin (posisi titik tetap per nomor). */
export function lookHeroTerapan(): LookHero[] {
  const simpan = bacaLook().filter((l) => l.jenis === "hero");
  return LOOK_HERO.map((asli, i) => {
    const ids = simpan.find((l) => l.urutan === i + 1)?.produk ?? asli.baju.map((b) => b.id);
    const baju: BajuLook[] = [];
    ids.forEach((id, k) => {
      const k2 = produkAktif(id);
      const slot = asli.baju[k] ?? asli.baju[asli.baju.length - 1];
      const bawaan = asli.baju.find((b) => b.id === id);
      if (!k2) return; // produk nonaktif/terhapus: titiknya tidak ditampilkan
      baju.push({
        id,
        // Nama, harga, ukuran selalu dari katalog; foto potongan khusus Hero dipakai bila produknya bawaan look ini
        nama: k2.nama,
        jenis: k2.jenis,
        harga: k2.harga,
        ukuran: urutkanUkuran(k2.ukuran.map((u) => u.ukuran)),
        gambar: bawaan?.gambar ?? urlGambar(k2.gambar),
        titik: slot.titik,
      });
    });
    return { ...asli, baju };
  });
}

/** LOOK_PRIA + PRODUK_PRIA dengan isi produk dari pengaturan admin. */
export function lookPriaTerapan(): { looks: LookPria[]; produk: Record<string, ProdukPria> } {
  const simpan = bacaLook().filter((l) => l.jenis === "pria");
  const produk: Record<string, ProdukPria> = {};
  // Kunci produk: kunci lama di PRODUK_PRIA bila ada (mis. "sneakers-krem" untuk "p-sneakers-krem"), selain itu id-nya
  const kunciUntuk = (id: string) => Object.keys(PRODUK_PRIA).find((k) => PRODUK_PRIA[k].id === id) ?? id;

  const looks = LOOK_PRIA.map((asli, i) => {
    const ids = simpan.find((l) => l.urutan === i + 1)?.produk ?? asli.item.map((k) => PRODUK_PRIA[k].id);
    const item: string[] = [];
    const titik: [number, number][] = [];
    const baru: number[] = [];
    ids.forEach((id, k) => {
      const k2 = produkAktif(id);
      if (!k2) return;
      const kunci = kunciUntuk(id);
      const lama = PRODUK_PRIA[kunci];
      produk[kunci] = {
        id,
        nama: k2.nama,
        kategori: k2.kategori,
        harga: k2.harga,
        // Foto produk Intro Pria (latar transparan) dipakai bila ada; produk lain memakai foto katalog
        gambar: lama?.gambar ?? urlGambar(k2.gambar),
        ukuran: urutkanUkuran(k2.ukuran.map((u) => u.ukuran)),
        deskripsi: k2.deskripsi,
        jenis: k2.jenis,
      };
      item.push(kunci);
      titik.push(asli.titik[k] ?? asli.titik[asli.titik.length - 1]);
      if (asli.baru?.includes(k + 1) && asli.item[k] === kunci) baru.push(item.length);
    });
    return { ...asli, item, titik, baru };
  });
  return { looks, produk };
}

/** GET /api/look — tempelkan pilihan produk dari server ke cache tampilan (nama & foto tetap dari aset front end). */
export async function muatLookDariServer(): Promise<void> {
  const r = await panggil<{ data: { jenis: JenisLook; urutan: number; produk: string[] }[] }>("/api/look");
  if (!r.data.length) return;
  tulisLook(
    bacaLook().map((l) => {
      const dariServer = r.data.find((x) => x.jenis === l.jenis && x.urutan === l.urutan);
      return dariServer && dariServer.produk.length === 3 ? { ...l, produk: dariServer.produk } : l;
    })
  );
}

// Jalankan sekali saat situs dibuka; bila server tidak bisa dihubungi, look bawaan tetap dipakai
if (typeof window !== "undefined") {
  void muatLookDariServer().catch(() => undefined);
}
