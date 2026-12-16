import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import "./KotakOtp.css";

/*
  KotakOtp — deretan kotak untuk kode OTP (satu digit per kotak).
  - Mengetik angka pindah otomatis ke kotak berikutnya; Backspace pindah mundur.
  - Bisa ditempel (paste) satu kode utuh, dan cocok dengan isi-otomatis kode dari SMS/email di HP.
  - Panah kiri/kanan menggeser kotak. Hanya angka yang diterima.
  Komponen ini "terkontrol": isinya (array digit) disimpan oleh halaman yang memakainya.
*/
type Props = {
  nilai: string[]; // panjang array = jumlah kotak, "" = kotak kosong
  ubah: (baru: string[]) => void;
  idDasar: string;
  salah?: boolean;
  nonaktif?: boolean;
  labelGrup: string; // dibaca pembaca layar, mis. "Kode OTP 6 digit"
  idPetunjuk?: string; // id teks yang menjelaskan kotak ini
  saatPenuh?: (kode: string) => void; // dipanggil saat semua kotak terisi lewat ketikan/tempel
};

export default function KotakOtp({ nilai, ubah, idDasar, salah, nonaktif, labelGrup, idPetunjuk, saatPenuh }: Props) {
  const ref = useRef<(HTMLInputElement | null)[]>([]);
  const panjang = nilai.length;

  const fokus = (i: number) => {
    const el = ref.current[Math.max(0, Math.min(panjang - 1, i))];
    el?.focus();
    el?.select();
  };

  // Isi mulai dari kotak ke-"awal" dengan deretan digit; sisanya dibuang
  function isi(awal: number, digit: string) {
    const baru = [...nilai];
    let i = awal;
    for (const d of digit) {
      if (i >= panjang) break;
      baru[i++] = d;
    }
    ubah(baru);
    fokus(i);
    if (baru.every(Boolean)) saatPenuh?.(baru.join(""));
  }

  function berubah(i: number, teks: string) {
    const digit = teks.replace(/\D/g, "");
    if (!digit) {
      // kotak dikosongkan (mis. lewat hapus di HP)
      const baru = [...nilai];
      baru[i] = "";
      ubah(baru);
      return;
    }
    isi(i, digit);
  }

  function tombol(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (!nilai[i] && i > 0) {
        // kotak ini sudah kosong: hapus kotak sebelumnya lalu mundur
        e.preventDefault();
        const baru = [...nilai];
        baru[i - 1] = "";
        ubah(baru);
        fokus(i - 1);
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      fokus(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      fokus(i + 1);
    }
  }

  function tempel(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const digit = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!digit) return;
    e.preventDefault();
    // Kode utuh ditempel di kotak mana pun = isi dari kotak pertama
    isi(digit.length >= panjang ? 0 : i, digit);
  }

  return (
    <div className={"otp" + (salah ? " otp--salah" : "")} role="group" aria-label={labelGrup} aria-describedby={idPetunjuk}>
      {nilai.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            ref.current[i] = el;
          }}
          id={`${idDasar}-${i}`}
          className={"otp__kotak" + (d ? " otp__kotak--isi" : "")}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          value={d}
          disabled={nonaktif}
          aria-label={`Digit ${i + 1} dari ${panjang}`}
          aria-invalid={salah || undefined}
          onChange={(e) => berubah(i, e.target.value)}
          onKeyDown={(e) => tombol(i, e)}
          onPaste={(e) => tempel(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
