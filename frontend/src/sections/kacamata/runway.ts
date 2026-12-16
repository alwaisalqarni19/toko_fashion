/*
  runway.ts — port JavaScript "runway" dari referensi/7-kacamata/main.ts (custom element RunwaySection).

  Logikanya sama dengan aslinya: cincin 12 model berpegas (desktop) / antrean klasik (HP),
  seret & lempar, roda trackpad, panah keyboard, putar otomatis dengan jeda, kabur di belakang,
  sapuan cahaya, kursor ikut, popup "lihat look" dengan pin produk, panel daftar,
  pemilih ukuran (di HP jadi lembar bawah), konfirmasi tambah, dan "Masukkan semua".
  Perubahan dari aslinya:
  - teks bahasa Indonesia, harga Rupiah (dirender React di Kacamata.tsx)
  - keranjang memakai keranjang toko (opsi.tambah), stok per ukuran dari katalog (opsi.stok)
  - 12 model langsung dirender React (tidak di-clone), lembar ukuran HP tidak dipindah ke <body>
  - tinggi section = tinggi layar dikurangi navbar toko
  - mengembalikan fungsi `bersihkan` supaya React bisa melepas semua event/timer
*/
import { terbangKeKeranjang } from "../../animations/keKeranjang";

export type BarangKacamata = { id: string; nama: string; harga: number; gambar: string; ukuran: string };

type Opsi = {
  tambah: (barang: BarangKacamata) => number; // jumlah yang benar-benar masuk (0 = ditolak stok)
  stok: (id: string, ukuran: string) => number;
};

// Teks yang dibuat lewat JavaScript
const TEKS = {
  pilihUkuran: "Pilih ukuran untuk: [items]",
  gagal: "Belum bisa masuk keranjang. Stoknya mungkin baru saja habis.",
  habis: "Habis",
  masuk: "Masuk keranjang",
  look: "Look",
};

type Body = {
  index: number;
  lookIndex: number;
  el: HTMLElement;
  hit: HTMLButtonElement;
  art: HTMLElement;
  x: number; // posisi di antrean klasik (HP)
  g: number;
  v: number;
  goal: number;
  trip: boolean;
  from: number;
  lastBlur: string;
  w: number;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const wrapMod = (val: number, mod: number) => ((val % mod) + mod) % mod;

// Tandai foto sudah siap ditampilkan (muncul halus, tanpa kedip setengah termuat)
function decodeImage(img: HTMLImageElement) {
  const mark = () => {
    if (img.naturalWidth > 0) img.classList.add("is-decoded");
  };
  if (img.complete && img.naturalWidth > 0) return mark();
  img.decode?.().then(mark).catch(() => img.addEventListener("load", mark, { once: true }));
  img.addEventListener("load", mark, { once: true });
}

export function pasangRunway(root: HTMLElement, opsi: Opsi): () => void {
  const count = 6;
  const bodyCount = 12;
  const K = 95; // kekakuan pegas
  const C = 2 * Math.sqrt(95); // redaman kritis

  // Pembersih event/timer/observer
  const bersih: (() => void)[] = [];
  function dengar(el: EventTarget, jenis: string, fn: (e: any) => void, o?: AddEventListenerOptions | boolean) {
    el.addEventListener(jenis, fn, o);
    bersih.push(() => el.removeEventListener(jenis, fn, o));
  }

  let index = 0;
  let target = 0;
  let cur = 0;
  let vel = 0;
  let still = false;
  let playing = false;
  let engaged = false;
  let panelHover = false;
  let zoomed = false;
  let visible = false;
  let dragging = false;

  let isMobile = false;
  let mode: "ring" | "classic" = "ring";
  let W = 800;
  let H = 600;
  let fs = 1.08;
  let unit = 240;
  let latchedVh = 0;
  let latchedWidth = 0;

  const mqMobile = matchMedia("(max-width: 749px)");
  const mqReduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mqHover = matchMedia("(hover: hover) and (pointer: fine)");
  let reducedMotion = mqReduced.matches;
  const fineHover = mqHover.matches;
  const speedMs = Math.max(1000, Number(root.dataset.speed || 5000));

  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const stage = q("[data-rw-stage]");
  const actorsEl = q("[data-rw-actors]");
  const panelEl = q(".rw__panel");
  const liveEl = q("[data-rw-live]");
  const piecesLabelEl = q("[data-rw-pieces]");
  const autoBtn = q<HTMLButtonElement>("[data-rw-auto]");
  let cursorEl: HTMLElement | null = q("[data-rw-cursor]");
  const lbEl = q("[data-rw-lb]");
  const lbStageEl = q("[data-rw-lb-stage]");
  const lbKickerEl = q("[data-rw-lb-kicker]");
  const lbNameEl = q("[data-rw-lb-name]");
  const lbCloseBtn = q<HTMLButtonElement>("[data-rw-zoom-close]");

  const heroes = Array.from(root.querySelectorAll<HTMLElement>("[data-rw-hero]"));
  const ticks = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rw-tick]"));
  const panels = Array.from(root.querySelectorAll<HTMLElement>("[data-rw-panel]"));

  let rafId = 0;
  let lastTime = 0;
  let autoTimer = 0;
  let resizeTimer = 0;
  let lbClearTimer = 0;
  let wheelAcc = 0;
  let wheelLockUntil = 0;
  let dragSuppressUntil = 0;

  // Status seret
  let dragPointerId = -1;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartTarget = 0;
  let dragAbandoned = false;
  let dragSamples: { x: number; time: number }[] = [];

  // Kursor ikut
  let cursorX = 0, cursorY = 0, cursorTX = 0, cursorTY = 0, cursorRaf = 0, cursorEntered = false;

  // Lembar ukuran di HP
  let activeSheetCard: HTMLElement | null = null;

  root.classList.add("rw--js");
  root.querySelectorAll<HTMLImageElement>("[data-model-image]").forEach(decodeImage);

  // ---------- Siapkan 12 model ----------
  const allModels = Array.from(actorsEl.querySelectorAll<HTMLElement>("[data-rw-model]"));
  const startOffset = reducedMotion ? 0 : 1.15; // mulai sedikit berputar -> putaran pembuka
  cur = -startOffset;
  target = 0;

  const bodies: Body[] = allModels.map((el, a) => {
    const hit = el.querySelector<HTMLButtonElement>(".rw__hit")!;
    const art = el.querySelector<HTMLElement>(".rw__art")!;
    hit.dataset.rwBodyIndex = String(a);
    return {
      index: a, lookIndex: a % count, el, hit, art,
      x: a + startOffset, g: a + startOffset, v: 0, goal: a, trip: false, from: a + startOffset, lastBlur: "", w: 0,
    };
  });

  if (fineHover) {
    root.classList.add("rw--cursor");
  } else {
    cursorEl?.remove();
    cursorEl = null;
  }

  root.querySelectorAll<HTMLElement>(".rw__item").forEach((card) => syncPicker(card, false));

  detectFeet();
  measure();
  setIndex(0, true);
  setStill(reducedMotion);
  renderAll();
  bindEvents();

  // Hanya beranimasi saat terlihat
  const visObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        visible = entry.isIntersecting;
        if (visible) {
          kick();
          if (playing) scheduleAuto();
        }
      }
    },
    { threshold: 0 }
  );
  visObserver.observe(root);
  bersih.push(() => visObserver.disconnect());

  // Muncul pertama kali (judul, panggung, panel) saat section masuk layar
  let revealObserver: IntersectionObserver | null = null;
  if (reducedMotion) {
    root.classList.add("is-revealed");
  } else {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          revealObserver?.disconnect();
          revealObserver = null;
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              root.classList.add("is-revealed");
              kick();
            })
          );
        }
      },
      { threshold: 0, rootMargin: "0px 0px -22% 0px" }
    );
    revealObserver.observe(root);
  }
  bersih.push(() => revealObserver?.disconnect());

  const resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(stage);
  bersih.push(() => resizeObserver.disconnect());

  dengar(window, "resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(measure, 120);
  }, { passive: true });
  dengar(document, "visibilitychange", () => {
    if (!document.hidden && visible) {
      kick();
      if (playing) scheduleAuto();
    }
  });
  dengar(mqReduced, "change", (ev: MediaQueryListEvent) => {
    reducedMotion = ev.matches;
    if (reducedMotion) {
      play(false);
      root.classList.add("is-revealed");
    }
  });

  if (root.dataset.autoplay === "true" && !reducedMotion) play(true);
  kick();

  // ---------- Kaki model: cari baris piksel terbawah supaya model "berdiri" di lantai ----------
  function detectFeet() {
    heroes.forEach((hero, lookIdx) => {
      const probe = hero.dataset.probe;
      if (!probe) return;
      const img = new Image();
      img.onload = () => {
        try {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const w = 48;
          const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          let lastRow = h - 1;
          let found = false;
          for (let y = h - 1; y >= 0 && !found; y--) {
            for (let x = 0; x < w; x++) {
              if (data[(y * w + x) * 4 + 3] > 40) {
                lastRow = y;
                found = true;
                break;
              }
            }
          }
          const val = (found ? clamp((h - 1 - lastRow) / h, 0, 0.4) : 0).toFixed(4);
          hero.querySelector<HTMLElement>(".rw__art")?.style.setProperty("--rw-foot", val);
          for (const b of bodies) if (b.lookIndex === lookIdx) b.art.style.setProperty("--rw-foot", val);
        } catch {
          // abaikan
        }
      };
      img.src = probe;
    });
  }

  // ---------- Ukur panggung ----------
  function measure() {
    const wasMobile = isMobile;
    isMobile = mqMobile.matches;
    if (wasMobile && !isMobile) dockSheet();

    const winW = window.innerWidth;
    const winH = window.innerHeight;
    let frameH: number;
    if (isMobile) {
      // Tinggi di HP dikunci supaya tidak melompat saat bilah alamat browser muncul/hilang
      if (!latchedVh || latchedWidth !== winW || Math.abs(winH - latchedVh) >= 160) {
        latchedVh = winH;
        latchedWidth = winW;
      }
      const pct = clamp(Number(root.dataset.mheightVh || 109), 50, 120);
      frameH = Math.round((latchedVh * pct) / 100);
    } else {
      const navbar = document.querySelector<HTMLElement>(".navbar");
      const headerH = navbar ? navbar.getBoundingClientRect().height : 0; // navbar toko (position: fixed)
      frameH = Math.max(380, Math.round(winH - headerH));
    }
    root.style.setProperty("--rw-frame-h", `${frameH}px`);

    const rect = stage.getBoundingClientRect();
    W = rect.width || stage.clientWidth || 800;
    H = rect.height || stage.clientHeight || 500;

    mode = isMobile ? "classic" : "ring";
    fs = mode === "ring" ? 1.08 : 1;
    root.style.setProperty("--rw-fs", String(fs));

    const modelH =
      mode === "ring"
        ? Math.max(200, Math.round((H - 34 - 18) / 1.08))
        : Math.max(200, Math.round(H - (isMobile ? 24 : 36) - 18));
    stage.style.setProperty("--rw-model-h", `${modelH}px`);

    const hx = mode === "ring" ? 0.5 * W : 0.3 * W;
    const hy = mode === "ring" ? 34 : 22;
    stage.style.setProperty("--rw-hx", `${hx.toFixed(1)}px`);
    stage.style.setProperty("--rw-hy", `${hy}px`);
    root.style.setProperty("--rw-ax", `${((hx / Math.max(1, W)) * 100).toFixed(2)}%`);

    unit = mode === "ring" ? Math.max(isMobile ? 90 : 120, 0.3 * W) : Math.max(90, W * 0.32 * 1.6);

    for (const s of bodies) s.w = s.el.offsetWidth || Math.round(modelH * 0.5625);
    if (zoomed) sizeLightboxModel();
    renderAll();
  }

  function setStill(val: boolean) {
    if (still === val) return;
    still = val;
    root.classList.toggle("rw--still", val);
  }

  function kick() {
    if (!rafId && visible && !document.hidden) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  // ---------- Satu langkah animasi (pegas) ----------
  function tick(now: number) {
    if (!visible || document.hidden) {
      rafId = 0;
      return;
    }
    const rawDt = lastTime ? (now - lastTime) / 1000 : 1 / 60;
    lastTime = now;
    const dt = Math.min(0.034, Math.max(0.001, rawDt));
    let moving = dragging;

    if (mode === "ring") {
      if (reducedMotion) {
        cur = target;
        vel = 0;
      } else {
        const h = dt / 3;
        for (let step = 0; step < 3; step++) {
          const acc = -K * (cur - target) - C * vel;
          vel += acc * h;
          cur += vel * h;
        }
        if (!dragging && Math.abs(cur - target) <= 0.0005 && Math.abs(vel) <= 0.0005) {
          cur = target;
          vel = 0;
        } else {
          moving = true;
        }
      }
    } else {
      for (const s of bodies) {
        if (reducedMotion) {
          s.x = s.g = s.goal;
          s.v = 0;
          s.trip = false;
          continue;
        }
        const tau = dragging ? 0.016 : s.trip ? 0.1 : 0.03 + 0.04 * Math.min(s.goal, 4);
        s.g += (s.goal - s.g) * (1 - Math.exp(-dt / tau));
        const h = dt / 3;
        for (let step = 0; step < 3; step++) {
          const acc = -K * (s.x - s.g) - C * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }
        if (s.trip && Math.abs(s.x - s.goal) < 0.02) s.trip = false;
        if (!dragging && Math.abs(s.x - s.goal) <= 0.0006 && Math.abs(s.v) <= 0.0006 && Math.abs(s.g - s.goal) <= 0.0006) {
          s.x = s.g = s.goal;
          s.v = 0;
          s.trip = false;
        } else {
          moving = true;
        }
      }
    }

    setStill(!moving);
    renderAll();
    if (moving) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
      lastTime = 0;
    }
  }

  // Taruh satu model di panggung (posisi, skala, transparansi, kabur, urutan tumpuk)
  function put(s: Body, x: number, bottom: number, scale: number, opacity: number, blur: number, z: number) {
    if (x + (s.w * scale) / 2 < -4 || x - (s.w * scale) / 2 > W + 4) opacity = 0;
    s.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    s.el.style.opacity = opacity.toFixed(3);
    s.el.style.zIndex = String(z);
    s.el.style.visibility = opacity < 0.01 ? "hidden" : "";
    s.el.style.pointerEvents = opacity < 0.5 ? "none" : "";
    const b = Math.round(blur * 10) / 10;
    const bf = b <= 0.05 ? "" : `blur(${b}px)`;
    if (bf !== s.lastBlur) {
      s.el.style.filter = bf;
      s.lastBlur = bf;
    }
  }

  function renderAll() {
    if (!W || !H) return;
    if (mode === "ring") {
      // Cincin: 12 model di lingkaran, dilihat dengan perspektif
      const cx = 0.5 * W;
      const R = (isMobile ? 0.72 : 0.62) * W;
      const P = (isMobile ? 1.9 : 1.65) * W;
      const floor = H - 34;
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / bodyCount;
      for (let a = 0; a < bodyCount; a++) {
        const s = bodies[a];
        let phi = ((a - cur) * step) % (2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        if (phi <= -Math.PI) phi += 2 * Math.PI;
        const zDepth = R * (1 - Math.cos(phi));
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        if (still && sl < 0.02) opacity = 0; // model depan diganti "hero" yang bisa diklik
        put(s, x, H - feet, scale, opacity, blur, Math.round(scale * 1000));
      }
    } else {
      // Antrean klasik (HP): model depan di kiri, sisanya mengecil ke kanan belakang
      const ax = 0.3, ay = 22, sx = 0.32, sy = 22, sr = 0.76, ex = 0.55, d = 4;
      for (let a = 0; a < bodyCount; a++) {
        const s = bodies[a];
        const x = s.x;
        let k = x;
        let e = -1;
        if (s.trip) {
          const denom = Math.max(0.0001, Math.abs(s.goal - s.from));
          const u = clamp(Math.abs(x - s.from) / denom, 0, 1);
          if (s.goal > s.from) {
            if (u < 0.5) e = 2 * u * 1.4;
            else k = s.goal + 2 * (1 - u);
          } else {
            if (u < 0.5) k = s.from + 2 * u;
            else e = 2 * (1 - u) * 1.4;
          }
        } else if (k < 0) {
          e = Math.min(-k, 1.4);
        }
        if (e >= 0) {
          // Model yang keluar: membesar, memudar, kabur
          put(s, W * (ax - ex * e), ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
        } else {
          let opacity = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (4 - k));
          if (still && Math.abs(k) < 0.02) opacity = 0;
          put(s, W * (ax + sx * k), ay + sy * k, Math.pow(sr, k), opacity, Math.min(0.9 * k, 3.2), 1000 - Math.round(10 * k));
        }
      }
    }
  }

  function updateClassicGoals(t: number) {
    for (let a = 0; a < bodyCount; a++) {
      const s = bodies[a];
      const newGoal = wrapMod(a - t, bodyCount);
      if (Math.abs(newGoal - s.goal) > bodyCount / 2) {
        s.trip = true;
        s.from = s.x;
      }
      s.goal = newGoal;
    }
  }

  function getBodyRank(a: number, refTarget: number) {
    if (mode === "ring") {
      let k = wrapMod(a - refTarget, bodyCount);
      if (k > bodyCount / 2) k -= bodyCount;
      return Math.round(k);
    }
    return Math.round(wrapMod(a - refTarget, bodyCount));
  }

  // ---------- Ganti look aktif ----------
  function setIndex(i: number, silent = false) {
    const prev = index;
    index = wrapMod(i, count);
    kick();

    // Model antrean terdekat bisa difokus keyboard
    const refT = Math.round(target);
    for (let a = 0; a < bodyCount; a++) {
      const s = bodies[a];
      const rank = getBodyRank(a, refT);
      const maxVis = mode === "ring" ? 2 : 3;
      const accessible = rank !== 0 && Math.abs(rank) <= maxVis;
      if (accessible) {
        s.el.removeAttribute("aria-hidden");
        s.hit.tabIndex = 0;
      } else {
        s.el.setAttribute("aria-hidden", "true");
        s.hit.tabIndex = -1;
      }
    }
    root.style.setProperty("--rw-progress", ((index + 1) / count).toFixed(3));
    if (silent) return;

    if (zoomed) closeZoom();
    if (isMobile) dockSheet();

    heroes.forEach((hero, idx) => {
      const isOn = idx === index;
      hero.classList.toggle("is-on", isOn);
      hero.classList.toggle("was", idx === prev && prev !== index);
      hero.setAttribute("aria-hidden", isOn ? "false" : "true");
      const zoomBtn = hero.querySelector<HTMLButtonElement>("[data-rw-zoom]");
      if (zoomBtn) zoomBtn.tabIndex = isOn ? 0 : -1;
    });

    // Sapuan cahaya
    if (!reducedMotion) {
      stage.classList.remove("is-sweep");
      void stage.offsetWidth;
      stage.classList.add("is-sweep");
    }

    const activeHero = heroes[index];
    if (liveEl && activeHero) liveEl.textContent = activeHero.dataset.label || "";

    ticks.forEach((tickEl, idx) => {
      tickEl.setAttribute("aria-current", idx === index ? "true" : "false");
      tickEl.classList.toggle("is-past", idx < index);
    });

    panels.forEach((p, idx) => {
      p.hidden = idx !== index;
      p.classList.remove("is-in");
    });
    const activePanel = panels[index];
    if (activePanel) {
      void activePanel.offsetWidth;
      activePanel.classList.add("is-in");
      const piecesText = activePanel.dataset.pieces || "3 barang";
      if (piecesLabelEl) {
        piecesLabelEl.textContent = piecesText;
        piecesLabelEl.classList.remove("is-swap");
        void piecesLabelEl.offsetWidth;
        piecesLabelEl.classList.add("is-swap");
      }
      const mhead = activePanel.querySelector<HTMLElement>(".rw__mhead");
      if (mhead) {
        mhead.classList.remove("is-swap");
        void mhead.offsetWidth;
        mhead.classList.add("is-swap");
      }
    }
    clearHot();
    restartAutoBar();
  }

  function moveTo(T: number) {
    target = T;
    updateClassicGoals(T);
    setStill(false);
    setIndex(wrapMod(Math.round(T), count), false);
    kick();
  }
  function next() {
    moveTo(Math.round(target) + 1);
  }
  function prev() {
    moveTo(Math.round(target) - 1);
  }
  function go(i: number) {
    let d = wrapMod(i - index, count);
    if (d > count / 2) d -= count;
    moveTo(Math.round(target) + d);
  }

  // ---------- Putar otomatis ----------
  function play(state: boolean) {
    if (state && reducedMotion) state = false;
    playing = state;
    root.classList.toggle("is-playing", state);
    autoBtn?.classList.toggle("is-playing", state);
    autoBtn?.setAttribute("aria-pressed", state ? "true" : "false");
    if (state) {
      restartAutoBar();
    } else {
      clearTimeout(autoTimer);
      ticks.forEach((t) => t.classList.remove("is-run"));
    }
  }

  // Pengunjung mulai berinteraksi -> putar otomatis berhenti
  function engage() {
    if (engaged) return;
    engaged = true;
    play(false);
  }

  function restartAutoBar() {
    clearTimeout(autoTimer);
    ticks.forEach((t) => t.classList.remove("is-run"));
    if (!playing) return;
    const activeTick = ticks[index];
    if (activeTick) {
      void activeTick.offsetWidth;
      activeTick.classList.add("is-run");
    }
    scheduleAuto();
  }

  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!playing) return;
    autoTimer = window.setTimeout(() => {
      // Jeda saat diseret, panel disorot mouse, popup terbuka, atau tab tersembunyi
      if (playing && visible && !dragging && !document.hidden && !panelHover && !zoomed && !engaged) next();
      else if (playing) restartAutoBar();
    }, speedMs);
  }

  // ---------- Sorot pin & kartu yang sama ----------
  function clearHot() {
    root.querySelectorAll(".is-hot").forEach((el) => el.classList.remove("is-hot"));
  }

  function hot(n: string, scroll = false) {
    clearHot();
    const pinScope = zoomed ? lbStageEl : heroes[index];
    const pin = pinScope?.querySelector<HTMLElement>(`[data-rw-pin="${n}"]`);
    const activePanel = panels[index];
    const card = activePanel?.querySelector<HTMLElement>(`[data-rw-card="${n}"]`);
    pin?.classList.add("is-hot");
    card?.classList.add("is-hot");
    if (scroll && card && activePanel) scrollCardIntoView(card, activePanel);
  }

  function scrollCardIntoView(card: HTMLElement, panel: HTMLElement) {
    const list = panel.querySelector<HTMLElement>(".rw__items");
    if (!list) return;
    const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
    if (list.scrollWidth > list.clientWidth + 2) {
      const cardRect = card.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      list.scrollBy({ left: cardRect.left - listRect.left - 20, behavior });
    } else if (list.scrollHeight > list.clientHeight + 2) {
      list.scrollTo({ top: Math.max(0, card.offsetTop - list.offsetTop - 12), behavior });
    } else {
      const rect = card.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight - 140) {
        window.scrollBy({ top: rect.top - 0.3 * window.innerHeight, behavior });
      }
    }
  }

  // ---------- Popup "lihat look" (model membesar, pin muncul) ----------
  function sizeLightboxModel() {
    const lbModel = lbStageEl.querySelector<HTMLElement>(".rw__lb-model");
    if (!lbModel) return;
    const h = Math.max(160, Math.min(lbStageEl.clientHeight, lbStageEl.clientWidth / 0.5625));
    lbModel.style.setProperty("--rw-model-h", `${Math.round(h)}px`);
    const img = lbModel.querySelector<HTMLImageElement>("[data-model-image]");
    if (img) img.sizes = `${Math.round(h * 0.5625)}px`;
  }

  function openZoom() {
    if (zoomed) return;
    engage();
    clearHot();
    clearTimeout(lbClearTimer);
    const hero = heroes[index];
    if (!hero) return;
    zoomed = true;

    const lbModel = document.createElement("div");
    lbModel.className = "rw__lb-model";
    const shadow = hero.querySelector(".rw__shadow")?.cloneNode(true);
    const fig = hero.querySelector(".rw__figure")?.cloneNode(true) as HTMLElement | undefined;
    if (shadow) lbModel.appendChild(shadow);
    if (fig) {
      fig.querySelector(".rw__zoom")?.remove();
      fig.querySelectorAll<HTMLButtonElement>("[data-rw-pin]").forEach((p) => (p.tabIndex = 0));
      const img = fig.querySelector<HTMLImageElement>("[data-model-image]");
      if (img) {
        img.loading = "eager";
        decodeImage(img);
      }
      lbModel.appendChild(fig);
    }
    lbStageEl.replaceChildren(lbModel);
    sizeLightboxModel();

    lbKickerEl.textContent = `${TEKS.look} ${String(index + 1).padStart(2, "0")}`;
    lbNameEl.textContent = hero.dataset.name || "";

    // FLIP: mulai dari posisi model di panggung, lalu membesar ke tengah
    const a = hero.querySelector(".rw__figure")?.getBoundingClientRect();
    const b = lbModel.querySelector(".rw__figure")?.getBoundingClientRect();
    root.classList.add("rw--zoom");
    lbEl.setAttribute("aria-hidden", "false");
    lbEl.inert = false;
    if (!reducedMotion && a && b && a.height > 0 && b.height > 0) {
      lbModel.style.transition = "none";
      lbModel.style.transformOrigin = "0 100%";
      lbModel.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
      void lbModel.getBoundingClientRect();
      lbModel.style.transition = "";
      lbModel.style.transform = "";
    }
    lbCloseBtn.focus({ preventScroll: true });
  }

  function closeZoom() {
    if (!zoomed) return;
    zoomed = false;
    clearHot();
    const lbModel = lbStageEl.querySelector<HTMLElement>(".rw__lb-model");
    const hero = heroes[index];
    if (!reducedMotion && lbModel && hero) {
      const a = hero.querySelector(".rw__figure")?.getBoundingClientRect();
      const b = lbModel.querySelector(".rw__figure")?.getBoundingClientRect();
      if (a && b && a.height > 0 && b.height > 0) {
        lbModel.style.transformOrigin = "0 100%";
        lbModel.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
      }
    }
    const focusInside = document.activeElement && lbEl.contains(document.activeElement);
    root.classList.remove("rw--zoom");
    lbEl.setAttribute("aria-hidden", "true");
    lbEl.inert = true;
    if (focusInside) stage.focus({ preventScroll: true });
    clearTimeout(lbClearTimer);
    lbClearTimer = window.setTimeout(() => {
      if (!zoomed) lbStageEl.replaceChildren();
    }, reducedMotion ? 0 : 950);
  }

  // ---------- Pemilih ukuran ----------
  function getPicker(card: HTMLElement) {
    return card.querySelector<HTMLElement>("[data-rw-picker]");
  }

  // Cek ukuran yang dipilih masih ada stoknya -> tombol konfirmasi aktif/nonaktif
  function syncPicker(card: HTMLElement, touched: boolean) {
    const picker = getPicker(card);
    if (!picker) return;
    const id = card.dataset.id || "";
    picker.querySelectorAll<HTMLLabelElement>(".rw__pill").forEach((pill) => {
      const input = pill.querySelector<HTMLInputElement>("input[data-rw-option]");
      if (input) pill.classList.toggle("is-unavailable", opsi.stok(id, input.value) <= 0);
    });
    const checked = picker.querySelector<HTMLInputElement>("input[data-rw-option]:checked");
    const confirmBtn = picker.querySelector<HTMLButtonElement>("[data-rw-confirm]");
    const confirmLabel = picker.querySelector<HTMLElement>("[data-rw-confirm-label]");
    if (checked && opsi.stok(id, checked.value) > 0) {
      card.dataset.selected = checked.value;
      if (confirmBtn) confirmBtn.disabled = false;
      if (confirmLabel) confirmLabel.textContent = TEKS.masuk;
    } else {
      card.dataset.selected = "";
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmLabel) confirmLabel.textContent = TEKS.habis;
    }
    if (touched) card.dataset.touched = "1";
  }

  function openPicker(card: HTMLElement, scrollIntoPanel = true) {
    const picker = getPicker(card);
    const addBtn = card.querySelector<HTMLButtonElement>("[data-rw-add]");
    if (!picker || !addBtn) return;
    syncPicker(card, false); // stok bisa berubah sejak halaman dibuka
    if (isMobile) {
      // Di HP: pemilih tampil sebagai lembar dari bawah layar
      dockSheet();
      activeSheetCard = card;
      picker.hidden = false;
      picker.classList.add("is-sheet");
      root.classList.add("rw--picking");
      card.classList.add("is-picking");
      addBtn.setAttribute("aria-expanded", "true");
    } else {
      picker.hidden = false;
      card.classList.add("is-picking");
      addBtn.setAttribute("aria-expanded", "true");
      if (scrollIntoPanel && panels[index]) scrollCardIntoView(card, panels[index]);
    }
    picker.querySelector<HTMLInputElement>("input[data-rw-option]:checked")?.focus({ preventScroll: true });
  }

  function closePicker(card: HTMLElement) {
    if (activeSheetCard === card) return dockSheet();
    const picker = getPicker(card);
    if (picker) picker.hidden = true;
    card.classList.remove("is-picking");
    card.querySelector<HTMLButtonElement>("[data-rw-add]")?.setAttribute("aria-expanded", "false");
  }

  // Tutup lembar ukuran HP
  function dockSheet() {
    root.classList.remove("rw--picking");
    if (!activeSheetCard) return;
    const card = activeSheetCard;
    const picker = getPicker(card);
    if (picker) {
      picker.hidden = true;
      picker.classList.remove("is-sheet");
    }
    card.classList.remove("is-picking");
    card.querySelector<HTMLButtonElement>("[data-rw-add]")?.setAttribute("aria-expanded", "false");
    activeSheetCard = null;
  }

  // ---------- Masuk keranjang ----------
  function addCardsToBag(cards: HTMLElement[], sizes: string[], panel: HTMLElement): boolean {
    const msgEl = panel.querySelector<HTMLElement>("[data-rw-msg]");
    let semuaMasuk = true;
    cards.forEach((c, i) => {
      const masuk = opsi.tambah({
        id: c.dataset.id || "",
        nama: c.dataset.title || "",
        harga: Number(c.dataset.price || 0),
        gambar: c.dataset.image || "",
        ukuran: sizes[i],
      });
      if (masuk <= 0) {
        semuaMasuk = false;
        syncPicker(c, true);
        return;
      }
      c.classList.add("is-added");
      closePicker(c);
      const addBtn = c.querySelector<HTMLButtonElement>("[data-rw-add]");
      if (addBtn) {
        if (addBtn.dataset.addedLabel) addBtn.setAttribute("aria-label", addBtn.dataset.addedLabel);
        addBtn.removeAttribute("aria-expanded");
        addBtn.disabled = true;
      }
      const img = c.querySelector<HTMLImageElement>(".rw__media img");
      if (img) terbangKeKeranjang(img);
    });
    if (isMobile && !reducedMotion && typeof navigator.vibrate === "function") navigator.vibrate(12);
    if (!semuaMasuk && msgEl) msgEl.textContent = TEKS.gagal;
    checkPanelCompletion(panel);
    return semuaMasuk;
  }

  function checkPanelCompletion(panel: HTMLElement) {
    const cards = Array.from(panel.querySelectorAll<HTMLElement>(".rw__item"));
    if (cards.length < 2) return;
    if (cards.every((c) => c.classList.contains("is-added"))) {
      panel.classList.add("is-complete");
      const msgEl = panel.querySelector<HTMLElement>("[data-rw-msg]");
      if (msgEl) msgEl.textContent = "";
      const cta = panel.querySelector<HTMLButtonElement>("[data-rw-all]");
      if (cta) cta.setAttribute("aria-disabled", "true");
    }
  }

  // "Masukkan semua": yang ukurannya sudah dipilih langsung masuk, sisanya dibukakan pemilih ukuran
  function handleAddFullLook(panel: HTMLElement) {
    if (panel.classList.contains("is-complete")) return;
    const msgEl = panel.querySelector<HTMLElement>("[data-rw-msg]");
    if (msgEl) msgEl.textContent = "";

    const cards = Array.from(panel.querySelectorAll<HTMLElement>(".rw__item")).filter((c) => !c.classList.contains("is-added"));
    const readyCards: HTMLElement[] = [];
    const readySizes: string[] = [];
    const pendingCards: HTMLElement[] = [];
    for (const c of cards) {
      syncPicker(c, false);
      if (c.dataset.touched === "1" && c.dataset.selected) {
        readyCards.push(c);
        readySizes.push(c.dataset.selected);
      } else {
        pendingCards.push(c);
      }
    }
    if (readyCards.length > 0 && !addCardsToBag(readyCards, readySizes, panel)) return;
    if (pendingCards.length > 0) {
      if (isMobile) openPicker(pendingCards[0], false);
      else pendingCards.forEach((c) => openPicker(c, false));
      scrollCardIntoView(pendingCards[0], panel);
      if (msgEl) msgEl.textContent = TEKS.pilihUkuran.replace("[items]", pendingCards.map((c) => c.dataset.title || "").join(", "));
    }
  }

  // ---------- Semua klik di dalam section ----------
  function handleActionClick(ev: Event) {
    const t = ev.target as HTMLElement;

    const pickClose = t.closest("[data-rw-pick-close]");
    if (pickClose) {
      const card = activeSheetCard || pickClose.closest<HTMLElement>(".rw__item");
      if (card) {
        closePicker(card);
        card.querySelector<HTMLButtonElement>("[data-rw-add]")?.focus({ preventScroll: true });
      } else {
        dockSheet();
      }
      return;
    }
    if (t.closest("[data-rw-zoom-close]")) return closeZoom();
    // Klik latar popup (di luar model) = tutup
    if (zoomed && t.closest("[data-rw-lb]") && !t.closest(".rw__lb-model") && !t.closest(".rw__lb-top")) return closeZoom();
    if (t.closest("[data-rw-zoom]")) return openZoom();
    if (t.closest("[data-rw-next]")) return next();
    if (t.closest("[data-rw-prev]")) return prev();

    const tickBtn = t.closest<HTMLButtonElement>("[data-rw-tick]");
    if (tickBtn) return go(Number(tickBtn.dataset.rwTick));

    if (t.closest("[data-rw-auto]")) {
      if (!playing) engaged = false;
      return play(!playing);
    }

    const pinBtn = t.closest<HTMLElement>("[data-rw-pin]");
    if (pinBtn) {
      engage();
      if (pinBtn.dataset.rwPin) hot(pinBtn.dataset.rwPin, true);
      return;
    }

    // Klik model di antrean: putar ke model itu (model depan = buka popup)
    const hitBtn = t.closest<HTMLButtonElement>("[data-rw-go]");
    if (hitBtn) {
      const bodyIdx = Number(hitBtn.dataset.rwBodyIndex ?? -1);
      if (bodyIdx >= 0) {
        const rank = getBodyRank(bodyIdx, Math.round(target));
        if (rank === 0) openZoom();
        else if (Math.abs(rank) < 6) moveTo(Math.round(target) + rank);
      }
      return;
    }

    const confirmBtn = t.closest<HTMLButtonElement>("[data-rw-confirm]");
    if (confirmBtn) {
      engage();
      const card = activeSheetCard || confirmBtn.closest<HTMLElement>(".rw__item");
      if (!card || card.classList.contains("is-added")) return;
      card.dataset.touched = "1";
      syncPicker(card, true);
      const panel = card.closest<HTMLElement>("[data-rw-panel]") || panels[index];
      const addBtn = card.querySelector<HTMLButtonElement>("[data-rw-add]");
      if (card.dataset.selected && panel && addCardsToBag([card], [card.dataset.selected], panel)) {
        addBtn?.focus({ preventScroll: true });
      }
      return;
    }

    const addBtn = t.closest<HTMLButtonElement>("[data-rw-add]");
    if (addBtn) {
      engage();
      const card = addBtn.closest<HTMLElement>(".rw__item");
      if (!card || card.classList.contains("is-added")) return;
      if (card.classList.contains("is-picking")) closePicker(card);
      else openPicker(card, true);
      return;
    }

    const allBtn = t.closest<HTMLButtonElement>("[data-rw-all]");
    if (allBtn) {
      engage();
      const panel = allBtn.closest<HTMLElement>("[data-rw-panel]");
      if (panel) handleAddFullLook(panel);
    }
  }

  function bindEvents() {
    // Klik sesaat setelah menyeret tidak dihitung sebagai klik
    dengar(root, "click", (ev: Event) => {
      if (performance.now() < dragSuppressUntil) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
    dengar(root, "click", handleActionClick);

    // Panel disorot mouse = putar otomatis menunggu
    dengar(panelEl, "pointerenter", (ev: PointerEvent) => {
      if (ev.pointerType === "mouse") panelHover = true;
    });
    dengar(panelEl, "pointerleave", (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      panelHover = false;
      restartAutoBar();
    });
    dengar(panelEl, "click", (ev: Event) => {
      if ((ev.target as HTMLElement).closest("button, a, input, select, label")) engage();
    });
    dengar(panelEl, "change", (ev: Event) => {
      engage();
      const input = (ev.target as HTMLElement).closest<HTMLInputElement>("input[data-rw-option]");
      const card = input?.closest<HTMLElement>(".rw__item");
      if (card) syncPicker(card, true);
    });

    // Mouse di atas kartu -> pin yang sama ikut menyala
    dengar(panelEl, "pointerover", (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const card = (ev.target as HTMLElement).closest<HTMLElement>("[data-rw-card]");
      if (card?.dataset.rwCard) hot(card.dataset.rwCard, false);
    });
    dengar(panelEl, "pointerout", (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const card = (ev.target as HTMLElement).closest<HTMLElement>("[data-rw-card]");
      const rel = ev.relatedTarget as Node | null;
      if (card && (!rel || !card.contains(rel))) clearHot();
    });

    // Keyboard: panah kiri/kanan di panggung, Esc menutup lembar/popup
    dengar(stage, "keydown", (ev: KeyboardEvent) => {
      if (ev.key === "ArrowRight") {
        ev.preventDefault();
        next();
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        prev();
      }
    });
    dengar(root, "keydown", (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      if (activeSheetCard) {
        ev.preventDefault();
        const prevCard = activeSheetCard;
        dockSheet();
        prevCard.querySelector<HTMLButtonElement>("[data-rw-add]")?.focus({ preventScroll: true });
      } else if (zoomed) {
        ev.preventDefault();
        closeZoom();
      }
    });

    // Geser dua jari ke samping di trackpad
    dengar(stage, "wheel", (ev: WheelEvent) => {
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
      ev.preventDefault();
      const now = performance.now();
      if (now < wheelLockUntil) return;
      wheelAcc += ev.deltaX;
      if (Math.abs(wheelAcc) > 45) {
        if (wheelAcc > 0) next();
        else prev();
        wheelAcc = 0;
        wheelLockUntil = now + 520;
      }
    }, { passive: false });

    // Seret / usap
    dengar(stage, "pointerdown", (ev: PointerEvent) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (zoomed) return;
      dragPointerId = ev.pointerId;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      dragStartTarget = target;
      dragAbandoned = false;
      dragSamples = [{ x: ev.clientX, time: performance.now() }];
    });

    dengar(stage, "pointermove", (ev: PointerEvent) => {
      if (fineHover && ev.pointerType === "mouse" && cursorEl) updateCursorTarget(ev);
      if (ev.pointerId !== dragPointerId || dragAbandoned) return;
      if (ev.pointerType === "mouse" && (ev.buttons & 1) === 0) return endDrag(ev);

      const dx = ev.clientX - dragStartX;
      const dy = ev.clientY - dragStartY;
      if (!dragging) {
        // Gerak lebih tegak = pengunjung sedang menggulir halaman, bukan menyeret
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          dragAbandoned = true;
          dragPointerId = -1;
          return;
        }
        if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
          dragging = true;
          root.classList.add("is-dragging");
          try {
            stage.setPointerCapture(ev.pointerId);
          } catch {
            // abaikan
          }
        }
      }
      if (dragging) {
        dragSamples.push({ x: ev.clientX, time: performance.now() });
        if (dragSamples.length > 6) dragSamples.shift();
        target = dragStartTarget - dx / unit;
        updateClassicGoals(target);
        setStill(false);
        kick();
      }
    });

    const onPointerFinish = (ev: PointerEvent) => {
      if (ev.pointerId === dragPointerId) endDrag(ev);
    };
    dengar(stage, "pointerup", onPointerFinish);
    dengar(stage, "pointercancel", onPointerFinish);

    if (fineHover && cursorEl) {
      dengar(stage, "pointerleave", (ev: PointerEvent) => {
        if (ev.pointerType !== "mouse") return;
        cursorEntered = false;
        cursorEl?.classList.remove("is-on", "is-link", "is-view");
      });
    }
  }

  // ---------- Kursor bulat yang mengikuti mouse ----------
  function updateCursorTarget(ev: PointerEvent) {
    if (!cursorEl) return;
    const rect = stage.getBoundingClientRect();
    const tx = ev.clientX - rect.left;
    const ty = ev.clientY - rect.top;
    cursorTX = tx;
    cursorTY = ty;
    if (!cursorEntered) {
      cursorEntered = true;
      cursorX = tx;
      cursorY = ty;
      cursorEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      cursorEl.classList.add("is-on");
    }
    const el = ev.target as HTMLElement;
    const overZoom = !dragging && !!el.closest(".rw__zoom");
    const overLink = !dragging && !!el.closest(".rw__pin, .rw__hit");
    cursorEl.classList.toggle("is-view", overZoom && !overLink);
    cursorEl.classList.toggle("is-link", overLink);
    if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);
  }

  function tickCursor() {
    cursorRaf = 0;
    if (!cursorEl || !cursorEntered) return;
    const factor = reducedMotion ? 1 : 0.18;
    cursorX += (cursorTX - cursorX) * factor;
    cursorY += (cursorTY - cursorY) * factor;
    cursorEl.style.transform = `translate3d(${cursorX.toFixed(1)}px, ${cursorY.toFixed(1)}px, 0)`;
    if (Math.abs(cursorTX - cursorX) > 0.2 || Math.abs(cursorTY - cursorY) > 0.2) cursorRaf = requestAnimationFrame(tickCursor);
  }

  // Lepas seretan: lemparan cepat memutar 1–2 look
  function endDrag(ev: PointerEvent) {
    dragPointerId = -1;
    if (!dragging) return;
    dragging = false;
    root.classList.remove("is-dragging");
    dragSuppressUntil = performance.now() + 60;
    try {
      if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId);
    } catch {
      // abaikan
    }
    const dx = ev.clientX - dragStartX;
    const first = dragSamples[0];
    const last = dragSamples[dragSamples.length - 1];
    const dtMs = first && last ? Math.max(1, last.time - first.time) : 16;
    const vx = first && last ? (last.x - first.x) / dtMs : 0;
    const from = Math.round(dragStartTarget);
    if (isMobile) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) moveTo(from - (dx > 0 ? 1 : -1));
      else moveTo(from);
    } else {
      let i = Math.round(target - (vx * 160) / unit);
      if (i === from && Math.abs(vx) > 0.3) i = from - (vx > 0 ? 1 : -1);
      moveTo(clamp(i, from - 2, from + 2));
    }
  }

  // ---------- Bersihkan saat section dilepas ----------
  return () => {
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(cursorRaf);
    clearTimeout(autoTimer);
    clearTimeout(resizeTimer);
    clearTimeout(lbClearTimer);
    dockSheet();
    bersih.forEach((f) => f());
  };
}
