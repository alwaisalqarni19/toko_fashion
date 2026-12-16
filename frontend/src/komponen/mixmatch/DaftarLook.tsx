import { cariKatalog, urlGambar } from "../../data/katalog";
import { formatRupiah } from "../../data/format";
import { SLOT, tidakAdaLagi, type LookSaya } from "./data";

/*
  "Look saya": daftar look tersimpan (localStorage "look-saya") dengan tombol Muat dan Hapus.
  Produk yang sudah dihapus admin dari katalog ditandai "tidak tersedia".
*/
type Props = { daftar: LookSaya[]; muat: (l: LookSaya) => void; hapus: (id: string) => void };

export default function DaftarLook({ daftar, muat, hapus }: Props) {
  if (!daftar.length) {
    return <p className="mm-look__kosong">Belum ada look tersimpan. Susun outfit di papan, beri nama, lalu simpan.</p>;
  }
  return (
    <ul className="mm-look">
      {daftar.map((l) => {
        const isi = SLOT.flatMap((s) => (l.isi[s.kunci] ? [{ slot: s, isi: l.isi[s.kunci]! }] : []));
        const ada = isi.filter((x) => !tidakAdaLagi(x.isi));
        const total = ada.reduce((n, x) => n + (cariKatalog(x.isi.id)?.harga ?? 0), 0);
        const hilang = isi.length - ada.length;
        return (
          <li key={l.id} className="mm-look__kartu">
            <div className="mm-look__foto" aria-hidden="true">
              {isi.map((x) => {
                const p = cariKatalog(x.isi.id);
                return p ? (
                  <img key={x.slot.kunci} src={urlGambar(p.gambar)} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span key={x.slot.kunci} className="mm-look__hilang">?</span>
                );
              })}
            </div>
            <div className="mm-look__teks">
              <strong>{l.nama}</strong>
              <span>
                {ada.length} item · {formatRupiah(total)}
              </span>
              {hilang > 0 && (
                <span className="mm-look__tidak">
                  {hilang} produk tidak tersedia
                  {": " + isi.filter((x) => tidakAdaLagi(x.isi)).map((x) => x.slot.label).join(", ")}
                </span>
              )}
            </div>
            <div className="mm-look__aksi">
              <button type="button" className="tombol-garis" onClick={() => muat(l)} aria-label={`Muat look ${l.nama}`}>Muat</button>
              <button type="button" className="mm-tautan" onClick={() => hapus(l.id)} aria-label={`Hapus look ${l.nama}`}>Hapus</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
