import { useEffect, useRef, type ReactNode } from "react";

/*
  KonfirmasiHapus — jendela konfirmasi sebelum tindakan yang tidak bisa dibatalkan.
  Fokus langsung ke tombol "Batal" (aman), Esc / klik latar = batal, Tab berputar di dalam jendela.
*/
type Props = {
  judul: string;
  children: ReactNode;
  labelYa: string;
  proses?: boolean;
  ya: () => void;
  batal: () => void;
};

export default function KonfirmasiHapus({ judul, children, labelYa, proses = false, ya, batal }: Props) {
  const kotakRef = useRef<HTMLDivElement>(null);
  const batalRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    batalRef.current?.focus();
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !proses) batal();
      // Kunci Tab di dalam jendela
      if (e.key === "Tab" && kotakRef.current) {
        const bisa = kotakRef.current.querySelectorAll<HTMLElement>("button:not([disabled])");
        const awal = bisa[0];
        const akhir = bisa[bisa.length - 1];
        if (e.shiftKey && document.activeElement === awal) {
          e.preventDefault();
          akhir.focus();
        } else if (!e.shiftKey && document.activeElement === akhir) {
          e.preventDefault();
          awal.focus();
        }
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [batal, proses]);

  return (
    <div className="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="konfirmasi-judul" aria-describedby="konfirmasi-isi">
      <button type="button" className="admin-modal__latar" aria-label="Batal" tabIndex={-1} onClick={() => !proses && batal()} />
      <div className="admin-modal__kotak admin-kartu" ref={kotakRef}>
        <span className="admin-modal__ikon" aria-hidden="true">!</span>
        <h2 id="konfirmasi-judul">{judul}</h2>
        <div id="konfirmasi-isi" className="admin-modal__isi">{children}</div>
        <div className="admin-modal__aksi">
          <button ref={batalRef} type="button" className="admin-tombol" onClick={batal} disabled={proses}>Batal</button>
          <button type="button" className="admin-tombol admin-tombol--bahaya" onClick={ya} disabled={proses}>
            {proses ? "Memproses…" : labelYa}
          </button>
        </div>
      </div>
    </div>
  );
}
