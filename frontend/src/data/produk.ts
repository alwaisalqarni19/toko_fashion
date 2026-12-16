// Data produk (placeholder). Gambar dan harga asli akan diganti pemilik nanti.
import blazerHitam from "../assets/img/produk/wanita-blazer-hitam.webp";
import trenchGading from "../assets/img/produk/wanita-trench-gading.webp";
import slipMarun from "../assets/img/produk/wanita-slip-marun.webp";
import blazerTaupe from "../assets/img/produk/wanita-blazer-taupe.webp";
import slipSampanye from "../assets/img/produk/wanita-slip-sampanye.webp";
import slipMutiara from "../assets/img/produk/wanita-slip-mutiara.webp";
import trenchTaupe from "../assets/img/produk/wanita-trench-taupe.webp";
import gaunMarun from "../assets/img/produk/wanita-gaun-marun.webp";

export type Produk = {
  id: string;
  nama: string;
  kategori: "wanita" | "pria" | "sepatu" | "tas" | "kacamata";
  harga: number; // rupiah
  gambar: string; // foto tampak depan (lokal)
  ukuran: string[];
  deskripsi: string;
  rak?: "lookbook" | "wanita" | "pria" | "streetwear" | "sepatu" | "tas" | "kacamata"; // rak di halaman Koleksi (dari katalog)
  jenis?: string; // mis. "Atasan", "Sepatu" (dari katalog)
};

// Posisi baju di lembar foto gantungan (lebar lembar 1360px):
// [atas, tinggi, tengah-X]. Dipakai untuk memotong tampak samping/depan/belakang.
export type Potongan = [number, number, number];

export type ProdukGantungan = Produk & {
  potongan: { samping: Potongan; depan: Potongan; belakang: Potongan };
};

const UKURAN = ["S", "M", "L", "XL"];

// 8 baju wanita di rel gantungan (data potongan dari referensi zip 2)
export const PRODUK_WANITA: ProdukGantungan[] = [
  {
    id: "w-blazer-hitam", nama: "Blazer Hitam Klasik", kategori: "wanita", harga: 1290000,
    gambar: blazerHitam, ukuran: UKURAN,
    deskripsi: "Wol tebal dengan potongan tegas. Cocok buat kerja, tetap enak dipakai jalan.",
    potongan: { samping: [44, 619, 185], depan: [79, 552, 175], belakang: [76, 515, 176] },
  },
  {
    id: "w-trench-gading", nama: "Trench Coat Gading", kategori: "wanita", harga: 1590000,
    gambar: trenchGading, ukuran: UKURAN,
    deskripsi: "Trench panjang warna gading dengan sabuk. Ringan, jatuhnya rapi.",
    potongan: { samping: [45, 860, 514], depan: [76, 900, 511], belakang: [60, 890, 508] },
  },
  {
    id: "w-slip-marun", nama: "Slip Dress Sutra Marun", kategori: "wanita", harga: 990000,
    gambar: slipMarun, ukuran: UKURAN,
    deskripsi: "Sutra halus warna marun, tali tipis. Pas buat acara malam.",
    potongan: { samping: [45, 876, 834], depan: [76, 913, 848], belakang: [60, 901, 845] },
  },
  {
    id: "w-blazer-taupe", nama: "Blazer Wol Taupe", kategori: "wanita", harga: 1190000,
    gambar: blazerTaupe, ukuran: UKURAN,
    deskripsi: "Blazer oversized warna taupe. Gampang dipadukan dengan apa saja.",
    potongan: { samping: [45, 606, 1169], depan: [80, 550, 1179], belakang: [76, 520, 1180] },
  },
  {
    id: "w-slip-sampanye", nama: "Slip Dress Sampanye", kategori: "wanita", harga: 890000,
    gambar: slipSampanye, ukuran: UKURAN,
    deskripsi: "Satin warna sampanye dengan potongan miring, jatuhnya mengikuti badan.",
    potongan: { samping: [1024, 937, 177], depan: [1024, 936, 177], belakang: [1026, 931, 175] },
  },
  {
    id: "w-slip-mutiara", nama: "Slip Dress Mutiara", kategori: "wanita", harga: 950000,
    gambar: slipMutiara, ukuran: UKURAN,
    deskripsi: "Sutra warna mutiara yang lembut. Simpel, tapi tetap mencuri perhatian.",
    potongan: { samping: [1024, 936, 511], depan: [1024, 940, 513], belakang: [1026, 929, 508] },
  },
  {
    id: "w-trench-taupe", nama: "Trench Coat Taupe", kategori: "wanita", harga: 1490000,
    gambar: trenchTaupe, ukuran: UKURAN,
    deskripsi: "Trench wol warna taupe, kancing dobel dan sabuk. Hangat tanpa berat.",
    potongan: { samping: [1024, 907, 825], depan: [1024, 894, 851], belakang: [1024, 901, 845] },
  },
  {
    id: "w-gaun-marun", nama: "Gaun Satin Marun", kategori: "wanita", harga: 1290000,
    gambar: gaunMarun, ukuran: UKURAN,
    deskripsi: "Gaun satin panjang dengan kerut di dada. Siap untuk malam spesial.",
    potongan: { samping: [1024, 962, 1166], depan: [1024, 938, 1185], belakang: [1024, 934, 1184] },
  },
];

// ---------- Data umum komponen Gantungan (rel zip 2, dipakai Wanita & Rel Streetwear) ----------
// Satu "tampak" baju (samping / depan / belakang) dalam satuan rel:
// url gambar, lebar seluruh gambar (sw), potongan [atas, tinggi, titik kait-X], dan lebar kotak tampilan.
export type Tampak = { url: string; sw: number; atas: number; tinggi: number; kaitX: number; kotak: number };
export type ItemGantungan = Produk & { tampak: { samping: Tampak; depan: Tampak; belakang?: Tampak } };

// Dari lembar foto (sprite) zip 2: lebar lembar 1360, kotak 340
export function tampakLembar(url: string, [atas, tinggi, kaitX]: Potongan): Tampak {
  return { url, sw: 1360, atas, tinggi, kaitX, kotak: 340 };
}

// Dari satu foto utuh (hanger di bagian atas foto): diskalakan supaya tingginya = `tinggi` satuan rel
export function tampakFoto(url: string, w: number, h: number, kaitX: number, tinggi = 640): Tampak {
  const s = tinggi / h;
  const kotak = 2 * Math.max(kaitX, w - kaitX) * s; // kotak cukup lebar agar foto tidak terpotong
  return { url, sw: w * s, atas: 0, tinggi: h * s, kaitX: kaitX * s, kotak };
}

// Urutan 20 baju di rel (indeks ke PRODUK_WANITA), sama seperti zip 2
export const URUTAN_REL_WANITA = [0, 1, 2, 3, 4, 0, 5, 6, 7, 0, 4, 1, 2, 3, 5, 6, 7, 1, 4, 3];

// ---------- Sepatu (section Sepatu: roda busur + etalase) ----------
// Foto sementara dari zip toko referensi (sepatu bermerek, tulisan merek sudah dihapus).
// 4 di antaranya varian warna rekayasa dari foto yang sama. Ganti dengan foto milik sendiri
// sebelum situs dipublikasikan di luar keperluan tugas (lihat README.md).
// Semua foto ada di src/assets/img/sepatu/; mengganti cukup menimpa file dengan nama yang sama.
const fotoSepatu = import.meta.glob("../assets/img/sepatu/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const sepatu = (nama: string) => fotoSepatu[`../assets/img/sepatu/${nama}.webp`];
export const UKURAN_SEPATU = ["40", "41", "42", "43", "44", "45", "46"];

export const PRODUK_SEPATU: Produk[] = [
  { id: "s-suede-hitam", nama: "Sneakers Suede Hitam", kategori: "sepatu", harga: 1290000, gambar: sepatu("sneakers-suede-hitam"), ukuran: UKURAN_SEPATU,
    deskripsi: "Suede hitam penuh dengan jahitan bergelombang. Kalem, cocok buat apa saja." },
  { id: "s-low-hitam-putih", nama: "Sneakers Low Hitam Putih", kategori: "sepatu", harga: 1490000, gambar: sepatu("sneakers-low-hitam-putih"), ukuran: UKURAN_SEPATU,
    deskripsi: "Mesh dan kulit hitam di atas sol putih tebal. Empuk dipakai seharian." },
  { id: "s-runner-cokelat", nama: "Runner Cokelat", kategori: "sepatu", harga: 1590000, gambar: sepatu("runner-cokelat"), ukuran: UKURAN_SEPATU,
    deskripsi: "Runner suede cokelat dan mesh hitam, sol chunky warna krem." },
  { id: "s-suede-zaitun", nama: "Sneakers Suede Zaitun", kategori: "sepatu", harga: 1290000, gambar: sepatu("sneakers-suede-zaitun"), ukuran: UKURAN_SEPATU,
    deskripsi: "Model suede yang sama dalam warna zaitun yang hangat." },
  { id: "s-low-navy", nama: "Sneakers Low Navy", kategori: "sepatu", harga: 1490000, gambar: sepatu("sneakers-low-navy"), ukuran: UKURAN_SEPATU,
    deskripsi: "Versi navy dari sneakers low favorit, sol tetap putih bersih." },
  { id: "s-runner-abu-biru", nama: "Runner Abu Biru", kategori: "sepatu", harga: 1590000, gambar: sepatu("runner-abu-biru"), ukuran: UKURAN_SEPATU,
    deskripsi: "Runner chunky dengan suede abu kebiruan." },
  { id: "s-suede-marun", nama: "Sneakers Suede Marun", kategori: "sepatu", harga: 1290000, gambar: sepatu("sneakers-suede-marun"), ukuran: UKURAN_SEPATU,
    deskripsi: "Suede marun yang tegas, enak dipadukan dengan denim." },
];

// ---------- Rel Streetwear (section kelima) ----------
// Foto sementara dari zip toko referensi (dipakai apa adanya, lihat README.md).
// Tiap baju punya foto tampak depan & samping; mantel juga tampak belakang.
const fotoSw = import.meta.glob("../assets/img/streetwear/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const sw = (nama: string) => fotoSw[`../assets/img/streetwear/${nama}.webp`];
// [lebar, tinggi, titik kait-X] tiap foto (diukur dengan Pillow)
const UKUR_SW: Record<string, [number, number, number]> = {
  "hoodie-hitam-depan": [627, 840, 314], "hoodie-hitam-samping": [240, 840, 130],
  "hoodie-abu-depan": [606, 840, 302], "hoodie-abu-samping": [257, 840, 135],
  "mantel-navy-depan": [517, 840, 257], "mantel-navy-samping": [294, 840, 141], "mantel-navy-belakang": [408, 640, 204],
  "kaos-reign-depan": [597, 840, 298], "kaos-reign-samping": [222, 840, 109],
  "hoodie-hijau-depan": [551, 840, 275], "hoodie-hijau-samping": [281, 840, 142],
  "sweatshirt-krem-depan": [578, 840, 288], "sweatshirt-krem-samping": [214, 840, 106],
};
const tSw = (nama: string, tinggi = 640) => { const [w, h, k] = UKUR_SW[nama]; return tampakFoto(sw(nama), w, h, k, tinggi); };

function bajuSw(kunci: string, nama: string, harga: number, deskripsi: string, belakang = false): ItemGantungan {
  return {
    id: "sw-" + kunci, nama, kategori: "pria", harga, gambar: sw(kunci + "-depan"), ukuran: UKURAN, deskripsi,
    tampak: {
      samping: tSw(kunci + "-samping"),
      depan: tSw(kunci + "-depan"),
      ...(belakang ? { belakang: tSw(kunci + "-belakang", 640 * 0.92) } : {}),
    },
  };
}

export const PRODUK_STREETWEAR: ItemGantungan[] = [
  bajuSw("mantel-navy", "Mantel Wol Navy", 1290000, "Mantel wol navy berkancing dua, sablon tulisan di punggung.", true),
  bajuSw("hoodie-abu", "Hoodie Abu Grafis", 649000, "Hoodie fleece abu dengan sablon tulisan besar."),
  bajuSw("hoodie-hitam", "Hoodie Hitam Bintang", 649000, "Hoodie hitam washed dengan grafis bintang."),
  bajuSw("sweatshirt-krem", "Sweatshirt Krem", 549000, "Sweatshirt crewneck krem, potongan oversize."),
  bajuSw("hoodie-hijau", "Hoodie Hijau Varsity", 649000, "Hoodie hijau botol dengan tulisan varsity krem."),
  bajuSw("kaos-reign", "Kaos Hitam Reign", 349000, "Kaos jersey hitam, kerah rib pink, sablon 'Reign'."),
];

// Urutan baju di rel (indeks ke PRODUK_STREETWEAR), mengikuti screenshot referensi
export const URUTAN_REL_STREETWEAR = [0, 1, 2, 3, 4, 5, 1, 0, 1, 3, 0, 4, 1, 0, 4, 2, 3];

// ---------- Tas (section ketujuh, rel lurus) ----------
// Foto dari zip toko referensi, dipakai apa adanya (lihat README.md). Tiap tas: depan & samping.
const fotoTas = import.meta.glob("../assets/img/tas/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const tasFoto = (nama: string) => fotoTas[`../assets/img/tas/${nama}.webp`];
// Semua foto tas berukuran 550x840 (depan) / 398x840 (samping); angka ketiga = titik kait-X
const UKUR_TAS: Record<string, [number, number, number]> = {
  "tas-cokelat-depan": [550, 840, 274], "tas-cokelat-samping": [398, 840, 199],
  "tas-zaitun-depan": [550, 840, 275], "tas-zaitun-samping": [398, 840, 198],
  "tas-hijau-depan": [550, 840, 276], "tas-hijau-samping": [398, 840, 204],
  "tas-oranye-depan": [550, 840, 282], "tas-oranye-samping": [398, 840, 199],
};
const tTas = (nama: string) => { const [w, h, k] = UKUR_TAS[nama]; return tampakFoto(tasFoto(nama), w, h, k, 560); };

function tas(kunci: string, nama: string, harga: number, deskripsi: string): ItemGantungan {
  return {
    id: "t-" + kunci, nama, kategori: "tas", harga, gambar: tasFoto(`tas-${kunci}-depan`), ukuran: ["Satu ukuran"], deskripsi,
    tampak: { samping: tTas(`tas-${kunci}-samping`), depan: tTas(`tas-${kunci}-depan`) },
  };
}

export const PRODUK_TAS: ItemGantungan[] = [
  tas("cokelat", "Tas Hobo Suede Cokelat", 1890000, "Tas hobo suede cokelat dengan aksen logam emas."),
  tas("zaitun", "Tas Bahu Zaitun", 1490000, "Tas bahu ramping warna zaitun, muat barang harian."),
  tas("hijau", "Tas Bucket Hijau", 1690000, "Tas bucket kulit hijau dengan tali pendek."),
  tas("oranye", "Tas Bahu Oranye", 1590000, "Tas bahu kulit oranye berbentuk bulan sabit."),
];

// Urutan 9 tas di rel (indeks ke PRODUK_TAS) dan tas yang terpilih di awal, mengikuti screenshot referensi
export const URUTAN_REL_TAS = [2, 3, 0, 2, 3, 1, 2, 3, 0];
export const TAS_AWAL = 7; // tas oranye menghadap depan

// ---------- Kacamata (section kedelapan di Beranda, setelah Tas) ----------
// 18 foto dipotong dari dua lembar 3x3 referensi/7-kacamata (satu berkas per produk).
// Harga & stok yang dipakai keranjang tetap dibaca dari katalog (seed-produk.json, id "k-...").
const fotoKacamata = import.meta.glob("../assets/img/kacamata/produk/*.webp", { eager: true, import: "default" }) as Record<string, string>;
export const UKURAN_KACAMATA = ["Sempit", "Sedang", "Lebar"];

function kacamata(kunci: string, nama: string, harga: number, deskripsi: string): Produk {
  return {
    id: "k-" + kunci, nama, kategori: "kacamata", rak: "kacamata", jenis: "Aksesori", harga,
    gambar: fotoKacamata[`../assets/img/kacamata/produk/${kunci}.webp`], ukuran: UKURAN_KACAMATA, deskripsi,
  };
}

// Urutan = 6 look x 3 barang (bingkai, lensa/pelengkap, aksesori), sama dengan referensi
export const PRODUK_KACAMATA: Produk[] = [
  kacamata("bingkai-kotak-lila", "Bingkai Kotak Lila", 489000, "Bingkai asetat lila bening, bentuk kotak tebal."),
  kacamata("lensa-warna", "Upgrade Lensa Warna", 199000, "Lensa berwarna lila lembut untuk bingkai pilihanmu."),
  kacamata("kotak-kulit", "Kotak Kacamata Kulit", 179000, "Kotak lipat kulit sintetis lila, tutup magnet."),
  kacamata("bingkai-cat-eye-hitam", "Bingkai Cat-Eye Hitam", 459000, "Bingkai cat-eye hitam dengan aksen paku kecil di ujung."),
  kacamata("lensa-polarisasi", "Upgrade Lensa Polarisasi", 249000, "Lensa gelap terpolarisasi, mengurangi silau di jalan."),
  kacamata("tali-satin", "Tali Kacamata Satin", 129000, "Tali kacamata satin abu, ujung karet anti-lepas."),
  kacamata("bingkai-bulat-kawat", "Bingkai Bulat Kawat", 399000, "Bingkai kawat perak tipis, bentuk bulat klasik."),
  kacamata("lensa-anti-radiasi", "Upgrade Lensa Anti Radiasi", 179000, "Lensa penyaring cahaya biru, enak buat lama di depan layar."),
  kacamata("kantong-mikrofiber", "Kantong Mikrofiber", 59000, "Kantong serut mikrofiber, sekalian buat lap lensa."),
  kacamata("bingkai-oval-emas", "Bingkai Oval Emas", 529000, "Bingkai logam warna emas, bentuk oval ramping."),
  kacamata("semprotan-lensa", "Semprotan Pembersih Lensa", 49000, "Cairan pembersih lensa 30 ml, aman untuk lapisan lensa."),
  kacamata("tali-mutiara", "Tali Kacamata Mutiara", 159000, "Tali kacamata manik mutiara dengan kait emas."),
  kacamata("bingkai-persegi-gelap", "Bingkai Persegi Gelap", 469000, "Bingkai persegi hitam dop dengan lensa gelap."),
  kacamata("lensa-gradasi", "Upgrade Lensa Gradasi", 219000, "Lensa gradasi abu, gelap di atas dan terang di bawah."),
  kacamata("kotak-keras", "Kotak Kacamata Keras", 119000, "Kotak cangkang keras abu tua, dalamnya berlapis beludru."),
  kacamata("bingkai-bulat-bening", "Bingkai Bulat Bening", 559000, "Bingkai bulat bening seperti kristal, ringan dipakai."),
  kacamata("lensa-bening", "Upgrade Lensa Bening", 159000, "Sepasang lensa bening standar, siap dipasang di bingkai."),
  kacamata("paket-pembersih", "Paket Pembersih Kacamata", 79000, "Semprotan pembersih dan lap lila dalam satu paket."),
];

// ---------- Stok per ukuran ----------
// Stok sekarang disimpan di katalog bersama (data/katalog.ts, diisi dari seed-produk.json),
// jadi admin bisa mengubahnya. Fungsi lama tetap diekspor dari sini supaya pemakainya tidak berubah.
export { stokUkuran, stokTotal } from "./katalog";
