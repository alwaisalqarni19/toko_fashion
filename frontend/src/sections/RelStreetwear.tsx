import Gantungan from "../components/Gantungan";
import { PRODUK_STREETWEAR, URUTAN_REL_STREETWEAR } from "../data/produk";

/*
  Section 5 — Rel Streetwear (acuan: referensi/5-sepatu/screenshot-rel.webp).
  Memakai ulang komponen Gantungan (rel zip 2) dengan data berbeda, mode "hover":
  baju tampak samping, lalu berputar menghadap depan saat disorot mouse (atau diketuk di HP).
  Rel digeser dengan seret atau scroll.
*/
export default function RelStreetwear() {
  return (
    <Gantungan
      id="streetwear"
      kelas="streetwear"
      produk={PRODUK_STREETWEAR}
      urutan={URUTAN_REL_STREETWEAR}
      mode="hover"
      labelAria="Rel streetwear"
      eyebrowA="KOLEKSI BARU"
      eyebrowB="STREETWEAR PREMIUM"
      petunjukMouse="Arahkan mouse ke baju, seret atau scroll untuk menggeser"
      petunjukSentuh="Geser rel untuk melihat semua"
      kalimat={<>Fleece tebal, potongan oversize.<br />Dibuat untuk dipakai lama.</>}
      tautan="Belanja koleksinya"
      cari={false}
    />
  );
}
