import { useId, useState } from "react";
import { JALUR_BINTANG } from "../../components/Bintang";

/*
  Input bintang 1–5 berupa radio group asli:
  - Tab masuk ke grup, panah kiri/kanan (atau atas/bawah) mengganti bintang, seperti radio biasa;
  - tiap pilihan punya aria-label ("3 bintang, Lumayan");
  - arahkan mouse = pratinjau, klik = pilih.
*/

const ARTI = ["Kurang", "Biasa saja", "Lumayan", "Bagus", "Suka banget"];

export default function PilihBintang({ nilai, ubah }: { nilai: number; ubah: (b: number) => void }) {
  const nama = useId();
  const [arah, setArah] = useState(0); // bintang yang sedang disorot mouse
  const tampil = arah || nilai;

  return (
    <fieldset className="pilih-bintang" onMouseLeave={() => setArah(0)}>
      <legend className="sr-only">Beri bintang</legend>
      {[1, 2, 3, 4, 5].map((b) => (
        <label key={b} className={"pilih-bintang__opsi" + (b <= tampil ? " is-isi" : "")} onMouseEnter={() => setArah(b)}>
          <input
            type="radio"
            name={nama}
            value={b}
            checked={nilai === b}
            onChange={() => ubah(b)}
            aria-label={`${b} bintang, ${ARTI[b - 1]}`}
          />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={JALUR_BINTANG} />
          </svg>
        </label>
      ))}
    </fieldset>
  );
}
