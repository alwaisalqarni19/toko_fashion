import Gantungan from "../components/Gantungan";
import { PRODUK_TAS, URUTAN_REL_TAS, TAS_AWAL } from "../data/produk";

/*
  Section 7 — Tas (paling akhir, di bawah Sepatu). Acuan: referensi/5-sepatu/screenshot-tas.png.
  Memakai ulang komponen Gantungan dengan varian rel lurus: tas tampak samping,
  tas terpilih menghadap depan (berganti saat tas lain disorot/diketuk),
  di bawahnya nama tas terpilih dan tombol pil yang membuka quick-view tas itu.
*/
export default function RelTas() {
  return (
    <Gantungan
      id="tas"
      kelas="tas"
      produk={PRODUK_TAS}
      urutan={URUTAN_REL_TAS}
      mode="hover"
      rel="lurus"
      awal={TAS_AWAL}
      bawah="tengah"
      tautanBuka
      ukuran={["Satu ukuran"]}
      cari={false}
      labelAria="Koleksi tas"
      eyebrowA="TAS"
      eyebrowB="GANTUNG DI REL"
      petunjukMouse="Arahkan ke tas · klik untuk lihat lebih dekat"
      petunjukSentuh="Ketuk tas · ketuk lagi untuk lihat lebih dekat"
      kalimat=""
      tautan="Belanja koleksinya"
    />
  );
}
