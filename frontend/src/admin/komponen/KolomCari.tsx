// Kolom cari untuk halaman admin (ikon kaca pembesar + tombol hapus isi)
type Props = { nilai: string; ubah: (v: string) => void; placeholder: string; label: string };

export default function KolomCari({ nilai, ubah, placeholder, label }: Props) {
  return (
    <div className="admin-cari">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 5 5" />
      </svg>
      <input type="search" value={nilai} onChange={(e) => ubah(e.target.value)} placeholder={placeholder} aria-label={label} />
      {nilai && (
        <button type="button" onClick={() => ubah("")} aria-label="Hapus kata kunci">×</button>
      )}
    </div>
  );
}
