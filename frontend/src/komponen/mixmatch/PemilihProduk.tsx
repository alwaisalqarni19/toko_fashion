import { urlGambar, type ProdukKatalog } from "../../data/katalog";
import { formatRupiah } from "../../data/format";
import { bisaDipilih, type Gender, type Slot } from "./data";

/*
  Pemilih produk: tab Pria/Wanita/Semua, daftar produk untuk jenis slot yang aktif.
  Foto dimuat malas (loading="lazy") supaya halaman tetap ringan walau katalog berisi puluhan produk.
*/
type Props = {
  slot: Slot;
  gender: Gender;
  gantiGender: (g: Gender) => void;
  produk: ProdukKatalog[];
  terpilihId?: string;
  pilih: (p: ProdukKatalog, img: HTMLImageElement | null) => void;
};

const TAB: { kunci: Gender; label: string }[] = [
  { kunci: "semua", label: "Semua" },
  { kunci: "wanita", label: "Wanita" },
  { kunci: "pria", label: "Pria" },
];

export default function PemilihProduk({ slot, gender, gantiGender, produk, terpilihId, pilih }: Props) {
  return (
    <section className="mm-pemilih" aria-labelledby="mm-pemilih-judul">
      <div className="mm-pemilih__kepala">
        <p className="halaman__label">Pilih untuk slot</p>
        <h2 id="mm-pemilih-judul" className="mm-pemilih__judul">{slot.label}</h2>
      </div>
      <div className="mm-tab" role="radiogroup" aria-label="Saring koleksi">
        {TAB.map((t) => (
          <button key={t.kunci} type="button" role="radio" aria-checked={gender === t.kunci} className="pil-pilih" onClick={() => gantiGender(t.kunci)}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="mm-pemilih__jumlah" aria-live="polite">
        {produk.length ? `${produk.length} produk ${slot.label.toLowerCase()}` : `Belum ada ${slot.label.toLowerCase()} di koleksi ${gender === "semua" ? "ini" : gender}. Coba tab lain, ya.`}
      </p>
      <ul className="mm-produk">
        {produk.map((p) => {
          const bisa = bisaDipilih(p);
          return (
            <li key={p.id}>
              <button
                type="button"
                className={"mm-produk__kartu" + (terpilihId === p.id ? " is-terpilih" : "")}
                disabled={!bisa}
                aria-pressed={terpilihId === p.id}
                aria-label={`${p.nama}, ${formatRupiah(p.harga)}${bisa ? `. Pasang di slot ${slot.label}` : ". Stok habis"}`}
                onClick={(e) => pilih(p, e.currentTarget.querySelector("img"))}
              >
                <span className="mm-produk__bingkai">
                  <img src={urlGambar(p.gambar)} alt="" loading="lazy" decoding="async" width="300" height="300" />
                  {!bisa && <span className="mm-produk__habis">Stok habis</span>}
                </span>
                <span className="mm-produk__nama">{p.nama}</span>
                <span className="mm-produk__harga">{formatRupiah(p.harga)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
