import { createRoot, type Root } from "react-dom/client";
import JendelaGoogle from "./JendelaGoogle";
import type { ProfilGoogle } from "../../context/AkunContext";

/*
  Membuka jendela simulasi Google di luar pohon React halaman (seperti popup Google yang asli),
  lalu mengembalikan profil yang dipilih, atau null kalau ditutup. Hanya satu jendela dalam satu waktu.
*/
let akar: Root | null = null;
let wadah: HTMLDivElement | null = null;

export function bukaJendelaGoogle(): Promise<ProfilGoogle | null> {
  if (akar) return Promise.resolve(null);
  const fokusSebelum = document.activeElement as HTMLElement | null;
  wadah = document.createElement("div");
  document.body.appendChild(wadah);
  akar = createRoot(wadah);

  return new Promise((selesai) => {
    akar!.render(
      <JendelaGoogle
        selesai={(profil) => {
          akar?.unmount();
          wadah?.remove();
          akar = null;
          wadah = null;
          if (fokusSebelum?.isConnected) fokusSebelum.focus();
          selesai(profil);
        }}
      />,
    );
  });
}
