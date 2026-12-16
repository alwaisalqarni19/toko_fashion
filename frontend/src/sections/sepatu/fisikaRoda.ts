/*
  fisikaRoda.ts — roda busur sepatu (dibangun ulang dari deskripsi; kode toko referensi tidak ada).

  Sepatu diletakkan di lintasan busur (potongan lingkaran besar yang pusatnya di atas layar),
  jadi sepatu terdepan paling bawah & paling besar, sisanya naik dan mengecil ke samping.
  Posisi roda digerakkan pegas (sedikit memantul) dan bisa diubah lewat:
  seret, roda mouse/trackpad, panah keyboard, klik sepatu samping, dan penggeser di bawah.
*/

type Opsi = {
  jumlah: number; // banyak sepatu
  onGanti: (indeks: number) => void; // sepatu terdepan berganti
};

export type KendaliRoda = { ke: (i: number) => void; bersihkan: () => void };

const K = 110; // kekakuan pegas
const C = 2 * Math.sqrt(K) * 0.72; // redaman < kritis -> sedikit memantul
const LANGKAH = 0.3; // sudut antar sepatu (radian)
const AWAL = 1; // mulai dari sepatu ke-2, jadi ada sepatu di kiri & kanan

export function pasangRoda(root: HTMLElement, opsi: Opsi): KendaliRoda {
  const N = opsi.jumlah;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = <T extends HTMLElement = HTMLElement>(nama: string) => root.querySelector(`[data-el="${nama}"]`) as T;
  const panggung = $("panggung");
  const sepatuEl = Array.from(root.querySelectorAll<HTMLElement>("[data-sepatu]"));
  const bayanganEl = Array.from(root.querySelectorAll<HTMLElement>("[data-bayangan]"));
  const jalur = $("jalur");
  const jempol = $("jempol");

  const bersih: (() => void)[] = [];
  function dengar(el: EventTarget, jenis: string, fn: (e: any) => void, o?: AddEventListenerOptions) {
    el.addEventListener(jenis, fn, o);
    bersih.push(() => el.removeEventListener(jenis, fn, o));
  }
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

  let pos = reduced ? AWAL : AWAL - 1.4; // mulai sedikit di kiri -> roda berputar masuk saat pertama terlihat
  let goal = AWAL;
  let vel = 0;
  let aktif = AWAL;
  let W = 0, H = 0, lebarSepatu = 400, unit = 200;
  let raf = 0, last = 0;
  let terlihat = false;
  let diseret = false;

  function ukur() {
    W = panggung.clientWidth;
    H = panggung.clientHeight;
    const hp = W < 760;
    lebarSepatu = hp ? W * 0.64 : Math.min(W * 0.4, 620);
    unit = lebarSepatu * 0.6; // jarak seret untuk pindah satu sepatu
    root.style.setProperty("--lebar-sepatu", lebarSepatu + "px");
    letakkan();
  }

  // ---- Letakkan setiap sepatu di busur ----
  function letakkan() {
    const hp = W < 760;
    const cx = W * (hp ? 0.5 : 0.6);
    const depanY = H * (hp ? 0.47 : 0.6); // titik terendah busur (sepatu terdepan)
    const R = W * (hp ? 1.7 : 0.95); // jari-jari busur
    const pusatY = depanY - R;
    for (let i = 0; i < N; i++) {
      const a = (i - pos) * LANGKAH;
      const jauh = Math.abs(a) / LANGKAH; // 0 = terdepan
      const dekat = clamp(1 - jauh, 0, 1);
      const s = 1 - 0.3 * clamp(jauh, 0, 2.2); // makin jauh makin kecil
      const x = cx + R * Math.sin(a);
      const y = pusatY + R * Math.cos(a);
      // Sepatu terdepan miring (ujung naik), lainnya mengikuti arah busur
      const putar = -14 * dekat + (a * 180) / Math.PI * 0.8;
      const opa = clamp(1.6 - jauh * 0.32, 0, 1);
      const blur = clamp((jauh - 0.6) * 0.9, 0, 2.5);
      const el = sepatuEl[i];
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${putar.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      el.style.opacity = opa.toFixed(3);
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(1)}px)` : "";
      el.style.zIndex = String(1000 - Math.round(jauh * 100));
      el.style.pointerEvents = opa < 0.3 ? "none" : "";
      // Bayangan lembut di bawah sepatu
      const b = bayanganEl[i];
      b.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + lebarSepatu * 0.22 * s).toFixed(1)}px, 0) translate(-50%, -50%) scale(${(s * (0.85 + 0.15 * dekat)).toFixed(4)})`;
      b.style.opacity = (opa * (0.55 + 0.45 * dekat)).toFixed(3);
    }
    // Penggeser ikut posisi roda
    const t = clamp(pos / (N - 1), 0, 1);
    jempol.style.left = `${(t * 100).toFixed(2)}%`;
  }

  // ---- Loop pegas ----
  function jalankan() {
    if (!raf && terlihat) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(t: number) {
    raf = 0;
    const dt = last ? Math.min(0.034, (t - last) / 1000) : 1 / 60;
    last = t;
    if (reduced) {
      pos = goal;
      vel = 0;
    } else if (!diseret) {
      const h = dt / 3;
      for (let k = 0; k < 3; k++) {
        const acc = -K * (pos - goal) - C * vel;
        vel += acc * h;
        pos += vel * h;
      }
    } else {
      pos += (goal - pos) * 0.5; // saat diseret, ikut jari dengan cepat
    }
    const diam = !diseret && Math.abs(pos - goal) < 5e-4 && Math.abs(vel) < 5e-4;
    if (diam) {
      pos = goal;
      vel = 0;
    }
    letakkan();
    if (!diam) jalankan();
  }

  function setAktif(i: number) {
    i = clamp(i, 0, N - 1);
    if (i === aktif) return;
    aktif = i;
    opsi.onGanti(i);
  }
  function ke(i: number) {
    goal = clamp(Math.round(i), 0, N - 1);
    setAktif(goal);
    jalankan();
  }

  // ---- Seret di panggung ----
  let mulaiX = 0, mulaiY = 0, mulaiGoal = 0, id = -1, turun = false, waktuAkhir = 0;
  let jejak: { x: number; t: number }[] = [];
  dengar(panggung, "pointerdown", (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    turun = true; id = e.pointerId; mulaiX = e.clientX; mulaiY = e.clientY; mulaiGoal = goal;
    jejak = [{ x: e.clientX, t: performance.now() }];
  });
  dengar(panggung, "pointermove", (e: PointerEvent) => {
    if (!turun || e.pointerId !== id) return;
    const dx = e.clientX - mulaiX, dy = e.clientY - mulaiY;
    if (!diseret) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { turun = false; return; } // scroll halaman
      if (Math.abs(dx) < 8) return;
      diseret = true;
      root.classList.add("is-diseret");
      try { panggung.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
    }
    jejak.push({ x: e.clientX, t: performance.now() });
    if (jejak.length > 6) jejak.shift();
    let g = mulaiGoal - dx / unit;
    if (g < 0) g *= 0.35; // ujung terasa "menahan"
    if (g > N - 1) g = N - 1 + (g - (N - 1)) * 0.35;
    goal = g;
    setAktif(Math.round(clamp(g, 0, N - 1)));
    jalankan();
  });
  function lepas(e: PointerEvent) {
    if (!turun || e.pointerId !== id) return;
    turun = false;
    if (!diseret) return;
    diseret = false;
    root.classList.remove("is-diseret");
    const a = jejak[0], b = jejak[jejak.length - 1];
    const v = b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0; // px/ms
    ke(goal - (v * 220) / unit); // lemparan
    waktuAkhir = performance.now();
  }
  dengar(panggung, "pointerup", lepas);
  dengar(panggung, "pointercancel", lepas);

  // Klik sepatu samping = putar ke sepatu itu
  dengar(panggung, "click", (e: MouseEvent) => {
    if (performance.now() - waktuAkhir < 80) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-sepatu]");
    if (el) ke(Number(el.dataset.sepatu));
  });

  // ---- Roda mouse / trackpad: putar roda; di ujung roda, halaman boleh lanjut scroll ----
  let akumulasi = 0, kunciSampai = 0;
  dengar(panggung, "wheel", (e: WheelEvent) => {
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if ((d > 0 && goal >= N - 1) || (d < 0 && goal <= 0)) return; // sudah di ujung
    e.preventDefault();
    const now = performance.now();
    if (now < kunciSampai) return;
    akumulasi += d;
    if (Math.abs(akumulasi) > 40) {
      ke(goal + (akumulasi > 0 ? 1 : -1));
      akumulasi = 0;
      kunciSampai = now + 280;
    }
  }, { passive: false });

  // ---- Keyboard ----
  dengar(panggung, "keydown", (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); ke(goal + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); ke(goal - 1); }
  });

  // ---- Penggeser "Geser rodanya" ----
  let geserId = -1;
  function dariPenggeser(clientX: number) {
    const r = jalur.getBoundingClientRect();
    const t = clamp((clientX - r.left) / r.width, 0, 1);
    goal = t * (N - 1);
    setAktif(Math.round(goal));
    jalankan();
  }
  dengar(jalur, "pointerdown", (e: PointerEvent) => {
    geserId = e.pointerId;
    try { jalur.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
    root.classList.add("is-geser");
    dariPenggeser(e.clientX);
  });
  dengar(jalur, "pointermove", (e: PointerEvent) => { if (e.pointerId === geserId) dariPenggeser(e.clientX); });
  const lepasGeser = (e: PointerEvent) => {
    if (e.pointerId !== geserId) return;
    geserId = -1;
    root.classList.remove("is-geser");
    ke(goal); // berhenti tepat di satu sepatu
  };
  dengar(jalur, "pointerup", lepasGeser);
  dengar(jalur, "pointercancel", lepasGeser);
  dengar(jalur, "keydown", (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); ke(goal + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); ke(goal - 1); }
    if (e.key === "Home") ke(0);
    if (e.key === "End") ke(N - 1);
  });

  // ---- Hanya animasi saat terlihat ----
  const io = new IntersectionObserver((en) => {
    terlihat = en[en.length - 1].isIntersecting;
    if (terlihat) jalankan();
  });
  io.observe(root);
  const ro = new ResizeObserver(ukur);
  ro.observe(panggung);
  ukur();
  opsi.onGanti(AWAL);

  return {
    ke,
    bersihkan() {
      bersih.forEach((f) => f());
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
    },
  };
}
