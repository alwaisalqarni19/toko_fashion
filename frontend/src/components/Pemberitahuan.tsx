import { useEffect } from "react";
import { useKeranjang } from "../context/KeranjangContext";
import "./Pemberitahuan.css";

/*
  Pemberitahuan kecil di pojok bawah (mis. "Stok tinggal 2").
  Isinya diatur KeranjangContext saat barang ditolak/dipotong karena stok,
  jadi berlaku untuk semua tombol "Masuk keranjang" di seluruh situs.
  Hilang sendiri setelah 4 detik, atau ditutup dengan tombol ×.
*/
export default function Pemberitahuan() {
  const { pemberitahuan, tutupPemberitahuan } = useKeranjang();

  useEffect(() => {
    if (!pemberitahuan) return;
    const t = window.setTimeout(tutupPemberitahuan, 4000);
    return () => clearTimeout(t);
  }, [pemberitahuan, tutupPemberitahuan]);

  return (
    <div className="pemberitahuan-wadah" role="status" aria-live="polite">
      {pemberitahuan && (
        // key: pemberitahuan baru = animasi muncul diulang
        <div className="pemberitahuan" key={pemberitahuan.kunci}>
          <span className="pemberitahuan__ikon" aria-hidden="true">!</span>
          <p>{pemberitahuan.teks}</p>
          <button type="button" onClick={tutupPemberitahuan} aria-label="Tutup pemberitahuan">×</button>
        </div>
      )}
    </div>
  );
}
