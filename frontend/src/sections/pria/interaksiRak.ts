/*
  interaksiRak.ts — port JavaScript referensi/4 ("Offcut").

  Dipertahankan: artboard yang diskalakan, 10 baju menyamping di rel (CSS 3D, rotateY),
  disorot = berputar menghadap + tetangga menyingkir + keterangan di bawahnya,
  klik = baju "diangkat" dari rel ke tampilan detail, prev/next dengan geser + blur,
  tutup = baju kembali ke rel, halaman di belakang memudar, marquee berjalan,
  keyboard (panah, Enter, Esc). Gambar baju dari satu sprite + poligon potong per baju.

  Yang diubah:
  - artboard melebar mengikuti section (latar & marquee penuh), HP memakai lebar acuan 700
  - tombol "See availability" (aslinya hiasan) membuka pilihan ukuran + "Masuk keranjang"
  - keyboard hanya aktif saat section ini sedang di layar
  - teks Indonesia, harga Rupiah, warna tema, gambar lokal
*/
import { PRODUK_RAK_PRIA } from "../../data/rakPria";
import { formatRupiah } from "../../data/format";
import { NAMA_TOKO } from "../../data/toko";
import type { ItemKeranjang } from "../../context/KeranjangContext";
import SHEET from "../../assets/img/pria/sprite-gantungan.webp";

type Opsi = { tambah: (item: Omit<ItemKeranjang, "jumlah">) => void };

// Geometri lembar sprite (sama seperti zip 4)
const SW = 2048, SH = 1360, CW = 409.6, CH = 530, PAD = 50, BW = CW + 2 * PAD;
const ROWY = [80, 700];
const AH = 1000; // tinggi artboard

export function pasangGantunganPria(section: HTMLElement, opsi: Opsi): () => void {
  const bersih: (() => void)[] = [];
  function dengar(el: EventTarget, jenis: string, fn: (e: any) => void) {
    el.addEventListener(jenis, fn);
    bersih.push(() => el.removeEventListener(jenis, fn));
  }
  const $ = <T extends HTMLElement = HTMLElement>(nama: string) => section.querySelector(`[data-el="${nama}"]`) as T;

  const ITEMS = PRODUK_RAK_PRIA;
  const N = ITEMS.length;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const art = $("art");
  const isi = $("isi");
  const rack = $("rack");
  const cap = $("cap");
  const capName = cap.querySelector("b")!;
  const capPrice = cap.querySelector("span")!;
  const big = $("big");
  const big2 = $("big2");
  const num = $("num");
  const nameEl = $("name");
  const priceEl = $("price");
  const info = $("info");
  const ukuranEl = $("ukuran");
  const masukBtn = $("masuk");
  const track = $("band");

  // Ukuran tata letak (diubah saat HP)
  let SLOT = 108, OPEN = 86, CX = 750, AW = 1500;
  let terlihat = false;

  // ---- Skala artboard (seperti fit() aslinya) ----
  function fit() {
    const W = section.clientWidth;
    const H = section.clientHeight;
    const hp = W < 760;
    const acuan = hp ? 700 : 1500; // lebar acuan
    const k = Math.min(W / acuan, H / AH);
    AW = W / k; // artboard selebar section
    const tinggi = H / k;
    CX = AW / 2;
    SLOT = hp ? 50 : 108;
    OPEN = hp ? 44 : 86;
    section.classList.toggle("hp", hp);
    art.style.width = AW + "px";
    art.style.height = tinggi + "px";
    art.style.transform = `scale(${k})`;
    isi.style.top = (tinggi - AH) / 2 + "px"; // isi setinggi 1000 di tengah
    art.style.setProperty("--isi-top", (tinggi - AH) / 2 + "px");
    section.style.setProperty("--rail-half", (hp ? 290 : 600) + "px");
    layout();
  }

  // ---- Marquee ----
  const kata = [NAMA_TOKO, "•", "EDISI TERBATAS", "•", "TANPA RESTOCK", "•"];
  for (let r = 0; r < 16; r++) {
    for (const t of kata) {
      const s = document.createElement("span");
      s.textContent = t;
      track.appendChild(s);
    }
  }

  // ---- Lukis satu baju dari sprite (ukuran px dihitung dari ukuran elemen) ----
  function paint(el: HTMLElement, k: number) {
    const ew = el.offsetWidth;
    const eh = el.offsetHeight;
    const col = k % 5;
    const row = Math.floor(k / 5);
    const xBox = col * CW - PAD;
    const yBox = ROWY[row];
    const sx = ew / BW;
    const sy = eh / CH;
    el.style.backgroundImage = `url("${SHEET}")`;
    el.style.backgroundSize = `${(SW / BW) * ew}px ${(SH / CH) * eh}px`;
    el.style.backgroundPosition = `${-xBox * sx}px ${-yBox * sy}px`;
    el.style.clipPath = ITEMS[k].clip;
  }

  let hov = -1;
  let open = -1;
  let closing = false;
  let ukuranDipilih = "";
  const G: HTMLElement[] = [];
  const timers: number[] = [];

  for (let k = 0; k < N; k++) {
    const g = document.createElement("div");
    g.className = "g";
    g.setAttribute("role", "listitem");
    g.tabIndex = 0;
    g.setAttribute("aria-label", `${ITEMS[k].nama}, ${formatRupiah(ITEMS[k].harga)}`);
    // Susunan: angkat (maju saat disorot) > ayun (berayun pelan) > bayangan di dinding + baju
    g.style.setProperty("--tunda", `${-(k * 0.7) % 5.5}s`); // tiap baju berayun tidak serempak
    g.innerHTML = `<div class="angkat"><div class="ayun"><i class="bayang"></i><i class="baju"></i></div></div><span class="lantai-bayang"></span>`;
    rack.appendChild(g);
    paint(g.querySelector<HTMLElement>(".bayang")!, k);
    paint(g.querySelector<HTMLElement>(".baju")!, k);
    dengar(g, "pointerenter", () => { if (open < 0) { hov = k; layout(); } });
    dengar(g, "focus", () => { if (open < 0) { hov = k; layout(); } });
    dengar(g, "click", () => openG(k));
    G.push(g);
  }
  dengar(rack, "pointerleave", () => { if (open < 0) { hov = -1; layout(); } });

  // ---- Susun baju di rel ----
  function layout() {
    for (let k = 0; k < N; k++) {
      let x = CX + (k - (N - 1) / 2) * SLOT;
      if (hov >= 0 && k !== hov) x += Math.sign(k - hov) * OPEN; // tetangga menyingkir
      G[k].style.left = `${x}px`;
      G[k].classList.toggle("face", k === hov);
    }
    section.classList.toggle("ada-sorot", hov >= 0);
    if (hov >= 0) {
      cap.style.left = G[hov].style.left;
      capName.textContent = ITEMS[hov].nama;
      capPrice.textContent = formatRupiah(ITEMS[hov].harga);
      cap.classList.add("on");
    } else {
      cap.classList.remove("on");
    }
  }

  function fill(k: number) {
    num.textContent = `${String(k + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
    nameEl.textContent = ITEMS[k].nama;
    priceEl.textContent = formatRupiah(ITEMS[k].harga);
    tutupUkuran();
  }

  // ---- Pilih ukuran & masuk keranjang ----
  function tutupUkuran() {
    info.classList.remove("pilih");
    ukuranDipilih = "";
    ukuranEl.querySelectorAll("[data-uk]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    masukBtn.textContent = "Masuk keranjang";
  }
  dengar($("pilih"), "click", () => info.classList.toggle("pilih"));
  dengar(ukuranEl, "click", (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-uk]");
    if (!b) return;
    ukuranDipilih = b.dataset.uk!;
    ukuranEl.querySelectorAll("[data-uk]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    masukBtn.textContent = "Masuk keranjang";
  });
  dengar(masukBtn, "click", () => {
    if (open < 0) return;
    if (!ukuranDipilih) {
      masukBtn.textContent = "Pilih ukuran dulu, ya";
      return;
    }
    const p = ITEMS[open];
    opsi.tambah({ id: p.id, nama: p.nama, harga: p.harga, gambar: p.gambar, ukuran: ukuranDipilih });
    masukBtn.textContent = "Masuk keranjang ✓";
    timers.push(window.setTimeout(() => { if (open >= 0) masukBtn.textContent = "Masuk keranjang"; }, 1600));
  });

  // Kunci scroll halaman selama detail terbuka
  const kunci = (ya: boolean) => { document.documentElement.style.overflow = ya ? "hidden" : ""; };

  // ---- Buka: baju diangkat dari rel ke tengah ----
  function openG(k: number, tampilkanUkuran = false) {
    if (open >= 0) return;
    open = k;
    hov = k;
    layout();
    const gx = parseFloat(G[k].style.left);
    big.getAnimations().forEach((a) => a.cancel());
    big.style.opacity = "";
    paint(big, k);
    fill(k);
    if (tampilkanUkuran) info.classList.add("pilih");
    section.classList.add("open");
    kunci(true);
    big.animate(
      [
        { transform: `translate(${gx - CX}px,-8px) scale(.61)`, opacity: 1 },
        { transform: "none", opacity: 1 },
      ],
      { duration: reduced ? 0 : 750, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
    );
    G[k].style.visibility = "hidden";
    $("close").focus({ preventScroll: true });
  }

  // ---- Sebelumnya / berikutnya: geser + blur ----
  function step(d: number) {
    if (open < 0 || closing) return;
    const from = open;
    open = (open + d + N) % N;
    fill(open);
    G[from].style.visibility = "";
    G[open].style.visibility = "hidden";
    hov = open;
    layout();
    const dur = reduced ? 0 : 600;

    big2.getAnimations().forEach((a) => a.cancel());
    paint(big2, from);
    big2.animate(
      [
        { transform: "none", opacity: 1, filter: "blur(0)" },
        { transform: `translateX(${-d * 120}px) scale(.94)`, opacity: 0, filter: "blur(6px)" },
      ],
      { duration: dur, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
    big.getAnimations().forEach((a) => a.cancel());
    paint(big, open);
    big.animate(
      [
        { transform: `translateX(${d * 120}px) scale(.94)`, opacity: 0, filter: "blur(6px)" },
        { transform: "none", opacity: 1, filter: "blur(0)" },
      ],
      { duration: dur, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
    );
  }

  // ---- Tutup: baju kembali ke rel ----
  function closeG() {
    if (open < 0 || closing) return;
    closing = true;
    const k = open;
    const gx = parseFloat(G[k].style.left);
    const dur = reduced ? 0 : 650;
    big.getAnimations().forEach((a) => a.cancel());
    big.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: `translate(${gx - CX}px,-8px) scale(.61)`, opacity: 1 },
      ],
      { duration: dur, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
    );
    section.classList.remove("open");
    kunci(false);
    timers.push(window.setTimeout(() => {
      G[k].style.visibility = "";
      big.getAnimations().forEach((a) => a.cancel());
      big.style.opacity = "0";
      open = -1;
      hov = -1;
      closing = false;
      layout();
      G[k].focus({ preventScroll: true });
    }, dur));
  }

  dengar($("prev"), "click", () => step(-1));
  dengar($("next"), "click", () => step(1));
  dengar($("close"), "click", closeG);
  dengar($("detHit"), "click", closeG);
  // Tombol di bawah rel: buka baju yang sedang disorot (atau yang pertama) dengan pilihan ukuran
  dengar($("avail"), "click", () => openG(hov >= 0 ? hov : 0, true));

  // ---- Keyboard (hanya saat section terlihat) ----
  dengar(window, "keydown", (e: KeyboardEvent) => {
    if (!terlihat) return;
    if (open < 0) {
      if (!section.contains(document.activeElement)) return;
      if (e.key === "ArrowRight") { hov = Math.min(N - 1, hov + 1); layout(); G[hov].focus({ preventScroll: true }); }
      else if (e.key === "ArrowLeft") { hov = hov < 0 ? N - 1 : Math.max(0, hov - 1); layout(); G[hov].focus({ preventScroll: true }); }
      else if (e.key === "Enter" && hov >= 0) openG(hov);
    } else {
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Escape") closeG();
    }
  });

  // ---- Parallax 3D: panggung (atau baju besar saat detail) miring mengikuti mouse ----
  const panggung = $("panggung");
  const bigMiring = $("bigMiring");
  const miring = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  function langkahMiring() {
    miring.raf = 0;
    miring.x += (miring.tx - miring.x) * 0.08;
    miring.y += (miring.ty - miring.y) * 0.08;
    if (open >= 0) {
      bigMiring.style.transform = `rotateY(${(miring.x * 10).toFixed(2)}deg) rotateX(${(-miring.y * 6).toFixed(2)}deg)`;
      panggung.style.transform = "";
    } else {
      panggung.style.transform = `rotateY(${(miring.x * 7).toFixed(2)}deg) rotateX(${(-miring.y * 4).toFixed(2)}deg)`;
      bigMiring.style.transform = "";
    }
    if (Math.abs(miring.tx - miring.x) > 0.001 || Math.abs(miring.ty - miring.y) > 0.001) miring.raf = requestAnimationFrame(langkahMiring);
  }
  if (!reduced) {
    dengar(section, "pointermove", (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = section.getBoundingClientRect();
      miring.tx = (e.clientX - r.left) / r.width - 0.5; // -0.5 .. 0.5
      miring.ty = (e.clientY - r.top) / r.height - 0.5;
      if (!miring.raf) miring.raf = requestAnimationFrame(langkahMiring);
    });
    dengar(section, "pointerleave", () => {
      miring.tx = 0;
      miring.ty = 0;
      if (!miring.raf) miring.raf = requestAnimationFrame(langkahMiring);
    });
  }
  bersih.push(() => cancelAnimationFrame(miring.raf));

  const io = new IntersectionObserver((entri) => { terlihat = entri[entri.length - 1].isIntersecting; }, { threshold: 0.3 });
  io.observe(section);
  const ro = new ResizeObserver(fit);
  ro.observe(section);
  fit();

  return () => {
    bersih.forEach((f) => f());
    io.disconnect();
    ro.disconnect();
    timers.forEach((t) => clearTimeout(t));
    kunci(false);
    rack.innerHTML = "";
    track.innerHTML = "";
    section.classList.remove("open");
  };
}
