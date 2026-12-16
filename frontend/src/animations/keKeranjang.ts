import { kurangiGerak } from "./scroll";

/*
  Animasi "terbang ke keranjang": salinan gambar barang melengkung dari posisinya
  ke angka KERANJANG di navbar, lalu angkanya memantul.
  Di HP menu navbar tertutup, jadi tujuannya tombol MENU.
*/
function cariTujuan(): HTMLElement | null {
  const kandidat = [".navbar__jumlah", ".navbar__toggle"];
  for (const sel of kandidat) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getClientRects().length && el.getBoundingClientRect().width > 0) return el;
  }
  return null;
}

// Pantulan kecil di elemen tujuan
export function pantulkan(el: HTMLElement) {
  el.animate(
    [{ transform: "scale(1)" }, { offset: 0.4, transform: "scale(1.5)" }, { transform: "scale(1)" }],
    { duration: 520, easing: "cubic-bezier(.3,1.6,.5,1)" }
  );
}

export function terbangKeKeranjang(gambar: HTMLImageElement) {
  const tujuan = cariTujuan();
  if (!tujuan) return;
  if (kurangiGerak()) {
    pantulkan(tujuan);
    return;
  }

  const a = gambar.getBoundingClientRect();
  const b = tujuan.getBoundingClientRect();

  // Salinan gambar diletakkan persis di atas gambar asli
  const salinan = gambar.cloneNode() as HTMLImageElement;
  salinan.removeAttribute("data-sepatu");
  salinan.className = "terbang-keranjang";
  Object.assign(salinan.style, {
    position: "fixed",
    left: a.left + "px",
    top: a.top + "px",
    width: a.width + "px",
    height: a.height + "px",
    margin: "0",
    zIndex: "9999",
    pointerEvents: "none",
    transform: "none",
    filter: "drop-shadow(0 18px 22px rgb(71 67 41 / .25))",
  });
  document.body.appendChild(salinan);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const akhir = Math.max(0.05, (b.height * 1.4) / a.height);

  const gerak = salinan.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
      { offset: 0.4, transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 120}px) scale(${(1 + akhir) * 0.5}) rotate(-12deg)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${akhir}) rotate(-20deg)`, opacity: 0.3 },
    ],
    { duration: 850, easing: "cubic-bezier(.55,.05,.35,1)", fill: "forwards" }
  );
  gerak.onfinish = () => {
    salinan.remove();
    pantulkan(tujuan);
  };
}
