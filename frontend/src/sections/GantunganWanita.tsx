import Gantungan from "../components/Gantungan";
import { PRODUK_WANITA, URUTAN_REL_WANITA, tampakLembar, type ItemGantungan } from "../data/produk";
import lembarSamping from "../assets/img/wanita/baju-samping.webp";
import lembarDepan from "../assets/img/wanita/baju-depan.webp";
import lembarBelakang from "../assets/img/wanita/baju-belakang.webp";

/*
  Section 2 — Gantungan Wanita. Port dari referensi/2 ("The Rail"),
  memakai komponen umum Gantungan (baju berputar menghadap depan saat disorot).
  Gambar baju dipotong dari tiga lembar foto (samping / depan / belakang).
*/
const PRODUK: ItemGantungan[] = PRODUK_WANITA.map((p) => ({
  ...p,
  tampak: {
    samping: tampakLembar(lembarSamping, p.potongan.samping),
    depan: tampakLembar(lembarDepan, p.potongan.depan),
    belakang: tampakLembar(lembarBelakang, p.potongan.belakang),
  },
}));

export default function GantunganWanita() {
  return (
    <Gantungan
      id="wanita"
      kelas="wanita"
      produk={PRODUK}
      urutan={URUTAN_REL_WANITA}
      mode="hover"
      labelAria="Koleksi wanita"
      eyebrowA="KOLEKSI WANITA"
      eyebrowB="GAUN & BLAZER"
      judul={<><span className="w0">JATUHNYA</span><span className="w1">PAS</span><span className="w2">di badan</span></>}
      petunjukMouse="Arahkan ke baju · klik untuk lihat lebih dekat"
      petunjukSentuh="Ketuk baju · ketuk lagi untuk lihat lebih dekat"
      kalimat={<>Sutra dan wol pilihan.<br />Dijahit rapi, awet dipakai.</>}
      tautan="Lihat koleksi lainnya"
    />
  );
}
