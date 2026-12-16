// Pengaturan scroll. Section yang di-pin GSAP (mis. Gantungan Wanita) dibungkus
// "pin-spacer"; posisi scroll-nya dihitung dari pembungkus itu.

// true kalau pengguna meminta animasi dikurangi
export function kurangiGerak(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function tinggiNavbar(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tinggi-navbar")) || 0;
}

// Posisi gulir tujuan untuk section (berhenti tepat di bawah navbar)
function posisiTujuan(id: string): number | null {
  const el = document.getElementById(id);
  if (!el) return null;
  if (id === "beranda") return 0; // Beranda (Hero) = paling atas halaman
  const induk = el.parentElement;
  const acuan = induk && induk.classList.contains("pin-spacer") ? induk : el;
  return Math.max(0, acuan.getBoundingClientRect().top + window.scrollY - tinggiNavbar());
}

let pemeriksa = 0;

// Scroll halus ke section dengan id tertentu.
// Guliran panjang bisa berhenti di tengah jalan kalau tinggi halaman berubah (gambar baru dimuat,
// pin GSAP dihitung ulang), jadi setelah guliran selesai posisinya dicek lagi dan dilanjutkan bila perlu.
export function scrollKeSection(id: string) {
  const tujuan = posisiTujuan(id);
  if (tujuan === null) return;
  const halus = !kurangiGerak();
  window.scrollTo({ top: tujuan, behavior: halus ? "smooth" : "auto" });

  const giliran = ++pemeriksa; // klik menu baru membatalkan pemeriksaan lama
  let sisaCoba = 2;
  const periksa = () => {
    if (giliran !== pemeriksa) return;
    const t = posisiTujuan(id);
    const batas = document.documentElement.scrollHeight - window.innerHeight; // tidak bisa lewat dasar halaman
    if (t === null || Math.abs(Math.min(t, batas) - window.scrollY) <= 4 || sisaCoba-- <= 0) return;
    window.scrollTo({ top: t, behavior: halus ? "smooth" : "auto" });
    tunggu();
  };
  const tunggu = () => {
    // "scrollend" (browser baru) atau cadangan waktu untuk browser lama
    if ("onscrollend" in window) window.addEventListener("scrollend", periksa, { once: true });
    else setTimeout(periksa, 1500);
  };
  tunggu();
}
