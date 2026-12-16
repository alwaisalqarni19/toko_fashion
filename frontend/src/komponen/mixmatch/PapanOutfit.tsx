import { cariKatalog, urlGambar } from "../../data/katalog";
import { formatRupiah } from "../../data/format";
import { ukuranTersedia, type IsiPapan, type KunciSlot, type Slot } from "./data";

/*
  Papan "flat lay": tiap slot = kartu foto berbingkai di atas papan Soft Sand (seperti rak Lookbook).
  Slot kosong = bingkai putus-putus berlabel. Klik slot = jadikan slot aktif (pemilih produk menyaring jenisnya).
*/
type Props = {
  slot: Slot[];
  isi: IsiPapan;
  aktif: KunciSlot;
  perluUkuran: Set<KunciSlot>;
  pilihSlot: (k: KunciSlot) => void;
  pilihUkuran: (k: KunciSlot, ukuran: string) => void;
  hapus: (k: KunciSlot) => void;
};

export default function PapanOutfit({ slot, isi, aktif, perluUkuran, pilihSlot, pilihUkuran, hapus }: Props) {
  return (
    <div className="mm-papan" role="group" aria-label="Papan outfit">
      {slot.map((s) => {
        const terisi = isi[s.kunci];
        const p = terisi ? cariKatalog(terisi.id) : undefined;
        const sedangAktif = aktif === s.kunci;
        const kurangUkuran = perluUkuran.has(s.kunci);
        return (
          <section
            key={s.kunci}
            className={`mm-slot mm-slot--${s.kunci}${terisi ? " is-terisi" : ""}${sedangAktif ? " is-aktif" : ""}${kurangUkuran ? " is-kurang" : ""}`}
            data-slot={s.kunci}
            aria-label={`Slot ${s.label}`}
          >
            {!terisi || !p ? (
              <button type="button" className="mm-slot__kosong" aria-pressed={sedangAktif} onClick={() => pilihSlot(s.kunci)}>
                <span className="mm-slot__plus" aria-hidden="true">+</span>
                <span className="mm-slot__label">{s.label}</span>
                <span className="mm-slot__ajak">{sedangAktif ? "Pilih dari daftar produk" : `Pilih ${s.label.toLowerCase()}`}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="mm-slot__foto"
                  aria-pressed={sedangAktif}
                  aria-label={`${s.label}: ${p.nama}. Ganti`}
                  onClick={() => pilihSlot(s.kunci)}
                >
                  <img src={urlGambar(p.gambar)} alt="" loading="lazy" decoding="async" />
                </button>
                <div className="mm-slot__info">
                  <span className="mm-slot__label">{s.label}</span>
                  <strong className="mm-slot__nama">{p.nama}</strong>
                  <span className="mm-slot__harga">{formatRupiah(p.harga)}</span>
                  <div className="mm-ukuran" role="radiogroup" aria-label={`Ukuran ${p.nama}`} data-ukuran-slot={s.kunci}>
                    {ukuranTersedia(p).map((u) => (
                      <button
                        key={u}
                        type="button"
                        role="radio"
                        aria-checked={terisi.ukuran === u}
                        className="mm-ukuran__pil"
                        onClick={() => pilihUkuran(s.kunci, u)}
                      >
                        {u === "Satu ukuran" ? "Satu ukuran" : u}
                      </button>
                    ))}
                  </div>
                  {kurangUkuran && <p className="mm-slot__salah">Pilih ukuran dulu, ya.</p>}
                  <div className="mm-slot__aksi">
                    <button type="button" className="mm-tautan" onClick={() => pilihSlot(s.kunci)}>Ganti</button>
                    <button type="button" className="mm-tautan" onClick={() => hapus(s.kunci)} aria-label={`Hapus ${p.nama} dari slot ${s.label}`}>
                      Hapus
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
