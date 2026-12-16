/*
  interaksiPria.ts — port JavaScript referensi/3 (runway.js, custom element <runway-section>).

  Dipertahankan: cincin 3D berpegas (desktop) dan barisan "classic" yang berjalan (HP),
  12 badan (6 look + 6 salinan), blur kedalaman, sapuan cahaya, seret + lempar, trackpad,
  keyboard, autoplay 5 detik dengan bar progres + tombol play/pause, kursor Geser/Lihat,
  popup "lihat look" (FLIP) dengan titik + tooltip, sorot titik <-> baris panel,
  tombol + -> pemilih ukuran (lembar bawah di HP), spinner/centang/burst,
  "Ambil satu look" (yang ukurannya belum dipilih dibukakan pemilihnya), toast,
  animasi muncul saat section terlihat, kurangi gerak.

  Yang diubah:
  - tidak ada lapisan "hero" terpisah: di mode ring/classic hero hanyalah salinan model
    terdepan saat diam, jadi langsung memakai model terdepan (tampilan sama)
  - posisi kaki dihitung sekali saat menyiapkan foto (disimpan di data), bukan dibaca dari piksel saat halaman dibuka
  - "styling bag" (dialog + unduh daftar) diganti keranjang toko (KeranjangContext)
  - teks Indonesia, harga Rupiah, warna/font tema
*/
import { lookPriaTerapan } from "../../data/look";
import type { ItemKeranjang } from "../../context/KeranjangContext";

type Opsi = { tambah: (item: Omit<ItemKeranjang, "jumlah">) => void };

const TEKS = {
  live: (n: number, nama: string) => `Look ${n}: ${nama}`,
  modelLabel: (n: number, nama: string) => `Look ${n}: ${nama}`,
  kicker: (n: number) => `Look ${String(n).padStart(2, "0")}`,
  item: (n: number) => `${n} item`,
  pilihUkuran: (nama: string) => `Pilih ukuran dulu, ya: ${nama}`,
  toastSatu: "Masuk keranjang!",
  toastLook: "Satu look masuk keranjang!",
  titik: (n: number, nama: string) => `${n}: ${nama}`,
};

const K = 95; // kekakuan pegas
const C = 2 * Math.sqrt(K); // redaman kritis
const LAG = 0.04; // jeda ikut per posisi (mode classic)
const SPEED = 5000; // autoplay 5 detik
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Body = {
  el: HTMLElement; fig: HTMLElement; hit: HTMLButtonElement;
  a: number; look: number; w: number; lastBlur: number;
  x: number; g: number; v: number; prevGoal: number; trip: boolean; from: number; // mode classic
};

export function pasangIntroPria(section: HTMLElement, opsi: Opsi): () => void {
  // Isi produk tiap look bisa diatur admin (data/look.ts); bentuk datanya sama dengan lookPria.ts
  const { looks: LOOK_PRIA, produk: PRODUK_PRIA } = lookPriaTerapan();
  const bersih: (() => void)[] = [];
  function dengar(el: EventTarget, jenis: string, fn: (e: any) => void, o?: AddEventListenerOptions | boolean) {
    el.addEventListener(jenis, fn, o);
    bersih.push(() => el.removeEventListener(jenis, fn, o));
  }
  const $ = <T extends HTMLElement = HTMLElement>(nama: string) => section.querySelector(`[data-el="${nama}"]`) as T;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mqHover = matchMedia("(hover: hover) and (pointer: fine)");

  const stage = $("stage");
  const actors = $("actors");
  const liveEl = $("live");
  const piecesEl = $("pieces");
  const lbEl = $("lb");
  const lbStage = $("lbStage");
  const lbKicker = $("lbKicker");
  const lbName = $("lbName");
  let cursorEl: HTMLElement | null = $("cursor");
  const ticks = Array.from(section.querySelectorAll<HTMLElement>("[data-rw-tick]"));
  const panels = Array.from(section.querySelectorAll<HTMLElement>("[data-rw-panel]"));
  const autoBtn = section.querySelector<HTMLElement>("[data-rw-auto]")!;
  const panelEl = section.querySelector<HTMLElement>(".rw__panel")!;

  // Toast (pesan kecil di bawah layar)
  const toast = document.createElement("div");
  toast.className = "pria-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.appendChild(toast);

  // ---- Keadaan ----
  const n = LOOK_PRIA.length; // 6 look
  const N = n * Math.ceil(8 / n); // 12 badan
  const startOffset = reduced ? 0 : 1.15; // putaran pembuka
  let index = 0;
  let target = 0;
  let cur = -startOffset;
  let vel = 0;
  let still = false;
  let visible = false;
  let raf = 0;
  let lastTs = 0;
  let W = 0, H = 0, fs = 1, unit = 200;
  let isMobile = false;
  let mode: "ring" | "classic" = "ring";
  let latchedVH = 0, lastW = 0;
  let dragging = false;
  let playing = false;
  let engaged = false;
  let panelHover = false;
  let zoomed = false;
  let autoTimer = 0, zoomCloseTimer = 0, toastTimer = 0, resizeTimer = 0;
  let wheelAcc = 0, wheelLockUntil = 0;
  let openSheetCard: HTMLElement | null = null;
  let sheetHost: HTMLElement | null = null;

  const wrapN = (v: number) => ((v % N) + N) % N;
  const signedRank = (a: number, i: number) => {
    let k = (((a - i) % N) + N) % N;
    if (k > N / 2) k -= N;
    return k;
  };

  // ---- Bangun 12 badan (6 look + 6 salinan) ----
  const bodies: Body[] = [];
  for (let a = 0; a < N; a++) {
    const look = a % n;
    const l = LOOK_PRIA[look];
    const el = document.createElement("div");
    el.className = "rw__model";
    el.dataset.index = String(a);
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      `<span class="rw__shadow"></span>` +
      `<div class="rw__figure"><div class="rw__art" style="--rw-foot:${l.kaki}">` +
      `<img src="${l.gambar}" alt="${l.nama}" draggable="false" decoding="async" loading="${a < n ? "eager" : "lazy"}">` +
      `<button type="button" class="rw__hit" data-rw-go="${a}" tabindex="-1" aria-label="${TEKS.modelLabel(look + 1, l.nama)}"></button>` +
      `</div></div>`;
    actors.appendChild(el);
    const goal = wrapN(a - target);
    bodies.push({
      el, fig: el.querySelector(".rw__figure")!, hit: el.querySelector(".rw__hit")!,
      a, look, w: 0, lastBlur: -1,
      x: goal + startOffset, g: goal + startOffset, v: 0, prevGoal: goal, trip: false, from: goal + startOffset,
    });
  }

  // ---- Kursor khusus (hanya mouse) ----
  const cursor = { x: 0, y: 0, tx: 0, ty: 0, on: false, raf: 0 };
  if (mqHover.matches) section.classList.add("rw--cursor");
  else if (cursorEl) { cursorEl.remove(); cursorEl = null; }

  // ---- Ukur ----
  function tinggiNavbar() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tinggi-navbar")) || 0;
  }

  function measure() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const wasMobile = isMobile;
    isMobile = vw <= 749;
    if (wasMobile && !isMobile) dockAllPickers();

    let frameH: number;
    if (isMobile) {
      // Tinggi HP "dikunci" supaya bilah alamat browser tidak membuat tata letak melompat
      if (latchedVH === 0 || vw !== lastW || Math.abs(vh - latchedVH) >= 160) {
        lastW = vw;
        latchedVH = vh;
      }
      frameH = latchedVH * 1.09;
    } else {
      frameH = Math.max(380, vh - tinggiNavbar());
    }
    section.style.setProperty("--rw-frame-h", `${Math.round(frameH)}px`);

    const rect = stage.getBoundingClientRect();
    W = rect.width;
    H = rect.height;

    const prevMode = mode;
    mode = isMobile ? "classic" : "ring";
    fs = mode === "ring" ? 1.08 : 1;

    let modelH: number;
    if (mode === "ring") {
      modelH = Math.max(200, Math.round((H - 34 - 18) / 1.08));
      unit = Math.max(isMobile ? 90 : 120, 0.3 * W);
    } else {
      modelH = Math.max(200, Math.round(H - (isMobile ? 24 : 36) - 18));
      unit = Math.max(90, W * 0.32 * 1.6);
    }
    stage.style.setProperty("--rw-model-h", `${modelH}px`);
    for (const s of bodies) s.w = s.el.offsetWidth || modelH * 0.5625;

    if (prevMode !== mode) {
      for (const s of bodies) {
        const goal = wrapN(s.a - target);
        s.x = goal; s.g = goal; s.v = 0; s.prevGoal = goal; s.trip = false;
      }
      setIndex(index, true);
    }
    renderAll();
  }

  // ---- Penempatan ----
  function put(s: Body, x: number, bottom: number, scale: number, opacity: number, blur: number, z: number) {
    const halfW = (s.w * scale) / 2;
    let op = opacity;
    if (x + halfW < -4 || x - halfW > W + 4) op = 0; // di luar layar
    const el = s.el;
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    el.style.opacity = op.toFixed(3);
    el.style.zIndex = String(z);
    el.style.visibility = op < 0.01 ? "hidden" : "visible";
    el.style.pointerEvents = op < 0.5 ? "none" : "";
    const b = Math.round(blur * 10) / 10;
    if (b !== s.lastBlur) {
      s.lastBlur = b;
      el.style.filter = b > 0.05 ? `blur(${b}px)` : "";
    }
  }

  function renderAll() {
    if (W <= 0 || H <= 0) return;
    if (mode === "ring") renderRing();
    else renderClassic();
  }

  // Cincin 3D: model di belakang mengecil ke arah cakrawala dan makin buram
  function renderRing() {
    const cx = 0.5 * W;
    const R = (isMobile ? 0.72 : 0.62) * W;
    const P = (isMobile ? 1.9 : 1.65) * W;
    const floor = H - 34;
    const horizon = 0.36 * H;
    const step = (Math.PI * 2) / N;
    for (const s of bodies) {
      let phi = ((s.a - cur) * step) % (Math.PI * 2);
      if (phi > Math.PI) phi -= Math.PI * 2;
      if (phi <= -Math.PI) phi += Math.PI * 2;
      const cosPhi = Math.cos(phi);
      const persp = P / (P + R * (1 - cosPhi));
      const sl = Math.abs(phi) / step;
      const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
      const x = cx + R * Math.sin(phi) * persp;
      const bottom = H - (horizon + (floor - horizon) * persp);
      const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
      const opacity = clamp((cosPhi + 0.55) / 0.3, 0, 1);
      put(s, x, bottom, scale, opacity, blur, Math.round(scale * 1000));
    }
  }

  // Barisan "classic" (HP): model berjalan maju, yang terdepan keluar melewati kamera
  function renderClassic() {
    const ax = isMobile ? 0.3 : 0.4, ay = isMobile ? 22 : 36;
    const sx = isMobile ? 0.32 : 0.125, sy = isMobile ? 22 : 58;
    const sr = 0.76, ex = isMobile ? 0.55 : 0.38, d = isMobile ? 4 : 5;
    for (const s of bodies) {
      const goal = wrapN(s.a - target);
      let k = s.x;
      let e = -1;
      if (s.trip) {
        const span = Math.abs(goal - s.from);
        const u = span > 1e-4 ? Math.abs(s.x - s.from) / span : 1;
        if (goal > s.from) {
          if (u < 0.5) e = 2 * u * 1.4;
          else k = goal + 2 * (1 - u);
        } else {
          if (u < 0.5) k = s.from + 2 * u;
          else e = 2 * (1 - u) * 1.4;
        }
      } else if (k < 0) {
        e = Math.min(-k, 1.4);
      }
      if (e >= 0) {
        put(s, W * (ax - ex * e), ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
      } else {
        const opacity = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
        put(s, W * (ax + sx * k), ay + sy * k, Math.pow(sr, k), opacity, Math.min(0.9 * k, 3.2), 1000 - Math.round(10 * k));
      }
    }
  }

  function setStill(v: boolean) {
    if (still === v) return;
    still = v;
    section.classList.toggle("rw--still", v);
  }

  // ---- Loop animasi ----
  function kick() {
    if (raf || !visible || document.hidden) return;
    lastTs = 0;
    raf = requestAnimationFrame(tick);
  }

  function tick(ts: number) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = lastTs ? Math.min(0.034, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;

    if (reduced) {
      cur = target; vel = 0;
      for (const s of bodies) {
        const goal = wrapN(s.a - target);
        s.x = goal; s.g = goal; s.v = 0; s.prevGoal = goal; s.trip = false;
      }
      setStill(true);
      renderAll();
      return;
    }

    let settled = true;
    const h = dt / 3;
    if (mode === "ring") {
      for (let i = 0; i < 3; i++) {
        const acc = -K * (cur - target) - C * vel;
        vel += acc * h;
        cur += vel * h;
      }
      if (!dragging && Math.abs(cur - target) <= 5e-4 && Math.abs(vel) <= 5e-4) {
        cur = target; vel = 0;
      } else settled = false;
    } else {
      for (const s of bodies) {
        const goal = wrapN(s.a - target);
        if (Math.abs(goal - s.prevGoal) > N / 2) { s.trip = true; s.from = s.x; } // pindah dari depan ke belakang
        s.prevGoal = goal;
        const tau = dragging ? 0.016 : s.trip ? 0.1 : 0.03 + LAG * Math.min(goal, 4);
        s.g += (goal - s.g) * (1 - Math.exp(-dt / tau));
        for (let i = 0; i < 3; i++) {
          const acc = -K * (s.x - s.g) - C * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }
        if (s.trip && Math.abs(s.x - goal) < 0.02) s.trip = false;
        if (!dragging && Math.abs(s.x - goal) <= 6e-4 && Math.abs(s.v) <= 6e-4) {
          s.x = goal; s.g = goal; s.v = 0; s.trip = false;
        } else settled = false;
      }
    }

    setStill(settled && !dragging);
    renderAll();
    if (!settled || dragging) raf = requestAnimationFrame(tick);
  }

  // ---- Ganti look ----
  function setIndex(raw: number, silent = false) {
    const r = Math.round(raw);
    const i = ((r % n) + n) % n;
    index = i;
    kick();

    // Model di samping yang terlihat bisa difokus keyboard
    for (const s of bodies) {
      let tampak: boolean;
      if (mode === "ring") {
        const k = signedRank(s.a, wrapN(Math.round(target)));
        tampak = Math.abs(k) <= 2;
      } else {
        const k = wrapN(s.a - Math.round(target));
        tampak = k <= 3;
      }
      if (tampak) { s.el.removeAttribute("aria-hidden"); s.hit.tabIndex = 0; }
      else { s.el.setAttribute("aria-hidden", "true"); s.hit.tabIndex = -1; }
    }

    if (silent) return;

    closeZoom(true);
    closeMobileSheet();
    section.style.setProperty("--rw-progress", ((i + 1) / n).toFixed(3));

    if (!reduced) {
      stage.classList.remove("is-sweep");
      void stage.offsetWidth;
      stage.classList.add("is-sweep");
    }
    liveEl.textContent = TEKS.live(i + 1, LOOK_PRIA[i].nama);

    ticks.forEach((t, idx) => {
      t.setAttribute("aria-current", idx === i ? "true" : "false");
      t.classList.toggle("is-past", idx < i);
    });

    panels.forEach((p, idx) => {
      p.classList.remove("is-in");
      p.hidden = idx !== i;
    });
    const aktif = panels[i];
    void aktif.offsetWidth;
    aktif.classList.add("is-in");
    piecesEl.textContent = TEKS.item(LOOK_PRIA[i].item.length);
    piecesEl.classList.remove("is-swap");
    void piecesEl.offsetWidth;
    piecesEl.classList.add("is-swap");

    clearHot();
    if (playing) restartAutoplay();
  }

  function moveTo(T: number) {
    target = T;
    setStill(false);
    setIndex(T);
  }
  const next = () => moveTo(Math.round(target) + 1);
  const prev = () => moveTo(Math.round(target) - 1);
  function go(i: number) {
    let d = (((i - index) % n) + n) % n;
    if (d > n / 2) d -= n;
    moveTo(Math.round(target) + d);
  }

  // ---- Autoplay ----
  function play(on: boolean) {
    playing = on;
    section.classList.toggle("is-playing", on);
    autoBtn.classList.toggle("is-playing", on);
    autoBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) restartAutoplay();
    else {
      clearTimeout(autoTimer);
      ticks.forEach((t) => t.classList.remove("is-run"));
    }
  }

  function restartAutoplay() {
    clearTimeout(autoTimer);
    ticks.forEach((t) => t.classList.remove("is-run"));
    const t = ticks[index];
    void t.offsetWidth;
    t.classList.add("is-run");
    autoTimer = window.setTimeout(() => {
      if (playing && visible && !dragging && !document.hidden && !panelHover && !zoomed && !engaged) next();
      else if (playing) restartAutoplay();
    }, SPEED);
  }

  // Pengunjung mulai belanja -> autoplay berhenti
  function engage() {
    if (engaged) return;
    engaged = true;
    play(false);
  }

  // ---- Sorot titik <-> baris panel ----
  function clearHot() {
    section.querySelectorAll(".is-hot").forEach((el) => el.classList.remove("is-hot"));
  }

  function hot(num: number, scroll = false) {
    clearHot();
    const pin = zoomed ? lbStage.querySelector(`[data-rw-pin="${num}"]`) : null;
    if (pin) pin.classList.add("is-hot");
    const card = panels[index].querySelector<HTMLElement>(`[data-rw-card="${num}"]`);
    if (card) {
      card.classList.add("is-hot");
      if (scroll) revealCard(card, panels[index]);
    }
  }

  function revealCard(card: HTMLElement, panel: HTMLElement) {
    const list = panel.querySelector<HTMLElement>(".rw__items");
    if (!list) return;
    const behavior: ScrollBehavior = reduced ? "auto" : "smooth";
    if (list.scrollWidth > list.clientWidth + 4) {
      const left = card.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft - 20;
      list.scrollTo({ left: Math.max(0, left), behavior });
    } else if (list.scrollHeight > list.clientHeight + 4) {
      list.scrollTo({ top: Math.max(0, card.offsetTop - list.offsetTop - 12), behavior });
    } else {
      const r = card.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight - 140) window.scrollBy({ top: r.top - 0.3 * window.innerHeight, behavior });
    }
  }

  // ---- Popup "lihat look" (FLIP) ----
  const frontBody = () => bodies[wrapN(Math.round(target))];

  function openZoom() {
    if (zoomed) return;
    engage();
    clearHot();
    clearTimeout(zoomCloseTimer);

    const l = LOOK_PRIA[index];
    const a = frontBody().fig.getBoundingClientRect(); // posisi model di panggung

    lbStage.innerHTML = "";
    const wrapper = document.createElement("div");
    wrapper.className = "rw__lb-model";
    const pins = l.item
      .map((k, pi) => {
        const p = PRODUK_PRIA[k];
        const [x, y] = l.titik[pi];
        const num = pi + 1;
        return `<button type="button" class="rw__pin" data-rw-pin="${num}" data-tip="${p.nama}" style="left:${x}%;top:${y}%;--pi:${num}" aria-label="${TEKS.titik(num, p.nama)}"><span class="rw__pin-dot">${num}</span></button>`;
      })
      .join("");
    wrapper.innerHTML =
      `<span class="rw__shadow"></span><div class="rw__figure"><div class="rw__art" style="--rw-foot:${l.kaki}">` +
      `<img src="${l.gambar}" alt="${l.nama}" draggable="false"><div class="rw__pins">${pins}</div></div></div>`;

    const sr = lbStage.getBoundingClientRect();
    const h = Math.max(160, Math.min(sr.height, sr.width / 0.5625));
    wrapper.style.setProperty("--rw-model-h", `${Math.round(h)}px`);
    lbStage.appendChild(wrapper);

    lbKicker.textContent = TEKS.kicker(index + 1);
    lbName.textContent = l.nama;
    zoomed = true;
    section.classList.add("rw--zoom");
    lbEl.setAttribute("aria-hidden", "false");

    if (!reduced && a.height > 0) {
      const b = wrapper.querySelector(".rw__figure")!.getBoundingClientRect();
      if (b.height > 0) {
        wrapper.style.transformOrigin = "0 100%";
        wrapper.style.transition = "none";
        wrapper.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
        void wrapper.offsetWidth;
        wrapper.style.transition = "";
        wrapper.style.transform = "";
      }
    }
    lbEl.querySelector<HTMLElement>("[data-rw-zoom-close]")!.focus({ preventScroll: true });
  }

  function closeZoom(immediate = false) {
    if (!zoomed) return;
    zoomed = false;
    const focusInside = lbEl.contains(document.activeElement);
    const wrapper = lbStage.querySelector<HTMLElement>(".rw__lb-model");
    if (!immediate && !reduced && wrapper) {
      // Kecil kembali ke posisi model di panggung
      const a = frontBody().fig.getBoundingClientRect();
      const b = wrapper.querySelector(".rw__figure")!.getBoundingClientRect();
      if (a.height > 0 && b.height > 0) {
        wrapper.style.transformOrigin = "0 100%";
        wrapper.style.transform = `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
      }
    }
    section.classList.remove("rw--zoom");
    lbEl.setAttribute("aria-hidden", "true");
    clearHot();
    clearTimeout(zoomCloseTimer);
    if (immediate || reduced) lbStage.innerHTML = "";
    else zoomCloseTimer = window.setTimeout(() => { if (!zoomed) lbStage.innerHTML = ""; }, 950);
    if (focusInside) stage.focus({ preventScroll: true });
  }

  // ---- Pemilih ukuran ----
  type Card = HTMLElement & { _picker?: HTMLElement };
  const pickerOf = (card: Card) => (card._picker ||= card.querySelector<HTMLElement>("[data-rw-picker]")!);
  const selected = (card: Card) => pickerOf(card).querySelector<HTMLInputElement>("input[data-rw-option]:checked")?.value || "";

  function openPicker(card: Card) {
    const picker = pickerOf(card);
    const btn = card.querySelector("[data-rw-add]")!;
    if (card.classList.contains("is-added")) return;
    if (card.classList.contains("is-picking")) { closePicker(card); return; }

    if (isMobile) {
      // HP: pemilih dipindah ke lembar bawah di <body>
      closeMobileSheet();
      const host = ensureSheetHost();
      host.querySelector(".rw__pick-scrim")!.after(picker);
      (picker as any)._ownerCard = card;
      picker.hidden = false;
      openSheetCard = card;
      section.classList.add("rw--picking");
      requestAnimationFrame(() => host.classList.add("is-open"));
    } else {
      picker.hidden = false;
      revealCard(card, card.closest<HTMLElement>("[data-rw-panel]")!);
    }
    card.classList.add("is-picking");
    btn.setAttribute("aria-expanded", "true");
    const checked = picker.querySelector<HTMLInputElement>("input:checked") || picker.querySelector<HTMLInputElement>("input");
    checked?.focus({ preventScroll: true });
  }

  function closePicker(card: Card) {
    const picker = pickerOf(card);
    if (picker.parentNode !== card) card.appendChild(picker); // kembalikan ke baris
    picker.hidden = true;
    card.classList.remove("is-picking");
    if (!card.classList.contains("is-added")) card.querySelector("[data-rw-add]")!.setAttribute("aria-expanded", "false");
    if (openSheetCard === card) {
      openSheetCard = null;
      section.classList.remove("rw--picking");
      sheetHost?.classList.remove("is-open");
    }
  }

  function closeMobileSheet(returnFocus = false) {
    if (!openSheetCard) return;
    const card = openSheetCard;
    closePicker(card);
    if (returnFocus) card.querySelector<HTMLElement>("[data-rw-add]")!.focus({ preventScroll: true });
  }

  function dockAllPickers() {
    section.querySelectorAll<Card>(".rw__item").forEach((card) => {
      if (card.classList.contains("is-picking")) closePicker(card);
    });
    openSheetCard = null;
    section.classList.remove("rw--picking");
    sheetHost?.classList.remove("is-open");
  }

  function ensureSheetHost() {
    if (!sheetHost) {
      const host = document.createElement("div");
      host.className = "pria-sheet";
      host.innerHTML = `<button type="button" class="rw__pick-scrim" data-rw-pick-close tabindex="-1" aria-hidden="true"></button>`;
      document.body.appendChild(host);
      sheetHost = host;
      dengar(host, "click", routeClick);
      dengar(host, "change", (e: Event) => {
        const radio = (e.target as HTMLElement).closest("input[data-rw-option]");
        if (!radio) return;
        engage();
        const card = (radio.closest("[data-rw-picker]") as any)?._ownerCard as Card | undefined;
        if (card) card.dataset.touched = "1";
      });
      dengar(host, "keydown", (e: KeyboardEvent) => {
        if (e.key === "Escape") { e.preventDefault(); closeMobileSheet(true); }
      });
    }
    return sheetHost;
  }

  // ---- Masuk keranjang ----
  function showToast(teks: string) {
    toast.textContent = teks;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-on"), 2500);
  }

  // Sedikit jeda supaya spinner terlihat (aslinya menunggu data katalog dimuat)
  const tunggu = (ms: number) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

  async function addToBag(cards: Card[]) {
    await tunggu(450);
    for (const card of cards) {
      const p = Object.values(PRODUK_PRIA).find((x) => x.id === card.dataset.id)!;
      opsi.tambah({ id: p.id, nama: p.nama, harga: p.harga, gambar: p.gambar, ukuran: selected(card) });
    }
    showToast(cards.length > 1 ? TEKS.toastLook : TEKS.toastSatu);
  }

  function markCardAdded(card: Card) {
    closePicker(card);
    card.classList.remove("is-loading");
    card.classList.add("is-added");
    const btn = card.querySelector<HTMLElement>("[data-rw-add]")!;
    btn.setAttribute("aria-label", btn.dataset.addedLabel || "");
    btn.removeAttribute("aria-expanded");
    if (isMobile && !reduced && navigator.vibrate) {
      try { navigator.vibrate(12); } catch { /* abaikan */ }
    }
  }

  function checkPanelComplete(panel: HTMLElement) {
    const cards = Array.from(panel.querySelectorAll(".rw__item"));
    if (cards.length >= 2 && cards.every((c) => c.classList.contains("is-added"))) {
      panel.classList.add("is-complete");
      const msg = panel.querySelector<HTMLElement>("[data-rw-msg]")!;
      msg.textContent = "";
      msg.hidden = true;
    }
  }

  async function confirmCard(card: Card) {
    if (card.classList.contains("is-added") || card.classList.contains("is-loading")) return;
    card.dataset.touched = "1";
    const panel = card.closest<HTMLElement>("[data-rw-panel]")!;
    const msg = panel.querySelector<HTMLElement>("[data-rw-msg]")!;
    msg.textContent = "";
    msg.hidden = true;
    card.classList.add("is-loading");
    await addToBag([card]);
    markCardAdded(card);
    checkPanelComplete(panel);
  }

  async function addFullLook(panel: HTMLElement) {
    if (panel.classList.contains("is-complete")) return;
    const cta = panel.querySelector<HTMLElement>("[data-rw-all]")!;
    if (cta.classList.contains("is-loading")) return;
    const msg = panel.querySelector<HTMLElement>("[data-rw-msg]")!;
    msg.textContent = "";
    msg.hidden = true;

    // Ukuran tidak ditebak: hanya item yang ukurannya sudah dipilih yang langsung masuk
    const cards = Array.from(panel.querySelectorAll<Card>(".rw__item")).filter((c) => !c.classList.contains("is-added"));
    const ready = cards.filter((c) => c.dataset.touched === "1");
    const pending = cards.filter((c) => c.dataset.touched !== "1");

    if (ready.length) {
      cta.classList.add("is-loading");
      ready.forEach((c) => c.classList.add("is-loading"));
      await addToBag(ready);
      ready.forEach(markCardAdded);
      checkPanelComplete(panel);
      cta.classList.remove("is-loading");
    }
    if (pending.length) {
      if (isMobile) openPicker(pending[0]);
      else {
        pending.forEach((c) => { if (!c.classList.contains("is-picking")) openPicker(c); });
        revealCard(pending[0], panel);
      }
      msg.textContent = TEKS.pilihUkuran(pending.map((c) => c.dataset.title).join(", "));
      msg.hidden = false;
    }
  }

  // ---- Semua klik di section (dan lembar ukuran) lewat satu pengatur ----
  function routeClick(e: MouseEvent) {
    const t = e.target as HTMLElement;
    const pickClose = t.closest("[data-rw-pick-close]");
    if (pickClose) { closeMobileSheet(true); return; }
    if (t.closest("[data-rw-zoom-close]")) { closeZoom(); return; }
    if (zoomed && (t === lbEl || t === lbStage)) { closeZoom(); return; } // klik di samping model
    if (t.closest("[data-rw-next]")) { next(); return; }
    if (t.closest("[data-rw-prev]")) { prev(); return; }
    const tick = t.closest<HTMLElement>("[data-rw-tick]");
    if (tick) { go(Number(tick.dataset.rwTick)); return; }
    if (t.closest("[data-rw-auto]")) {
      if (!playing) engaged = false;
      play(!playing);
      return;
    }
    const pin = t.closest<HTMLElement>("[data-rw-pin]");
    if (pin) { engage(); hot(Number(pin.dataset.rwPin), true); return; }
    const goBtn = t.closest<HTMLElement>("[data-rw-go]");
    if (goBtn) {
      const a = Number(goBtn.dataset.rwGo);
      const k = mode === "ring" ? signedRank(a, wrapN(Math.round(target))) : wrapN(a - Math.round(target));
      if (k !== 0 && Math.abs(k) < 6) moveTo(Math.round(target) + k); // model samping -> ke depan
      else openZoom(); // model terdepan -> buka popup
      return;
    }
    const confirmBtn = t.closest("[data-rw-confirm]");
    if (confirmBtn) {
      const picker = confirmBtn.closest("[data-rw-picker]") as any;
      const card = (picker?._ownerCard || confirmBtn.closest(".rw__item")) as Card;
      if (card) confirmCard(card);
      return;
    }
    const add = t.closest("[data-rw-add]");
    if (add) { openPicker(add.closest<Card>(".rw__item")!); return; }
    const all = t.closest("[data-rw-all]");
    if (all) { addFullLook(all.closest<HTMLElement>("[data-rw-panel]")!); return; }
  }
  dengar(section, "click", routeClick);

  // Klik setelah menyeret diabaikan
  let dragEnd = 0;
  dengar(stage, "click", (e: MouseEvent) => {
    if (performance.now() - dragEnd < 60) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  // Interaksi di panel = mulai belanja
  dengar(panelEl, "click", (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input, select, label")) engage();
  });
  dengar(panelEl, "change", (e: Event) => {
    const radio = (e.target as HTMLElement).closest("input[data-rw-option]");
    if (!radio) return;
    engage();
    const card = radio.closest<HTMLElement>(".rw__item");
    if (card) card.dataset.touched = "1";
  });
  dengar(panelEl, "pointerenter", (e: PointerEvent) => { if (e.pointerType === "mouse") panelHover = true; });
  dengar(panelEl, "pointerleave", () => {
    panelHover = false;
    if (playing) restartAutoplay();
  });
  // Arahkan ke baris = sorot titiknya
  dengar(panelEl, "pointerover", (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const card = (e.target as HTMLElement).closest<HTMLElement>(".rw__item");
    if (card) hot(Number(card.dataset.rwCard));
  });
  dengar(panelEl, "pointerout", (e: PointerEvent) => {
    const card = (e.target as HTMLElement).closest(".rw__item");
    if (card && !card.contains(e.relatedTarget as Node)) clearHot();
  });

  // ---- Seret / usap ----
  const drag = { down: false, id: -1, x0: 0, y0: 0, t: 0, samples: [] as { x: number; time: number }[] };
  dengar(stage, "pointerdown", (e: PointerEvent) => {
    if (zoomed) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.down = true; drag.id = e.pointerId; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.t = target;
    drag.samples = [{ x: e.clientX, time: performance.now() }];
  });
  dengar(stage, "pointermove", (e: PointerEvent) => {
    onCursorMove(e);
    if (!drag.down || e.pointerId !== drag.id) return;
    if (e.pointerType === "mouse" && (e.buttons & 1) === 0) { endDrag(e); return; }
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!dragging) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag.down = false; return; } // scroll halaman
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        dragging = true;
        section.classList.add("is-dragging");
        try { stage.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
        updateCursorState(e.target as HTMLElement);
      } else return;
    }
    drag.samples.push({ x: e.clientX, time: performance.now() });
    if (drag.samples.length > 6) drag.samples.shift();
    target = drag.t - dx / unit;
    setStill(false);
    kick();
  });
  function endDrag(e: PointerEvent) {
    if (!drag.down || e.pointerId !== drag.id) return;
    drag.down = false;
    if (!dragging) return;
    dragging = false;
    section.classList.remove("is-dragging");
    try { stage.releasePointerCapture(e.pointerId); } catch { /* abaikan */ }
    const dx = e.clientX - drag.x0;
    const first = drag.samples[0], last = drag.samples[drag.samples.length - 1];
    const dt = last.time - first.time;
    const vx = dt > 0 ? (last.x - first.x) / dt : 0;
    const from = Math.round(drag.t);
    if (isMobile) {
      // HP: satu usapan = satu look
      moveTo(Math.abs(dx) > 30 || Math.abs(vx) > 0.3 ? from - (dx > 0 ? 1 : -1) : from);
    } else {
      let i = Math.round(target - (vx * 160) / unit);
      if (i === from && Math.abs(vx) > 0.3) i = from + (vx < 0 ? 1 : -1);
      moveTo(clamp(i, from - 2, from + 2));
    }
    dragEnd = performance.now();
  }
  dengar(stage, "pointerup", endDrag);
  dengar(stage, "pointercancel", endDrag);

  // Trackpad geser ke samping
  dengar(stage, "wheel", (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || zoomed) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLockUntil) return;
    wheelAcc += e.deltaX;
    if (Math.abs(wheelAcc) > 45) {
      if (wheelAcc > 0) next(); else prev();
      wheelAcc = 0;
      wheelLockUntil = now + 520;
    }
  }, { passive: false });

  // Keyboard
  dengar(stage, "keydown", (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    else if (e.key === "Enter" && !zoomed && e.target === stage) { e.preventDefault(); openZoom(); }
  });
  dengar(section, "keydown", (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (openSheetCard) closeMobileSheet(true);
    else closeZoom();
  });

  // ---- Kursor khusus ----
  function updateCursorState(target_: HTMLElement | null) {
    if (!cursorEl) return;
    const hit = !dragging && target_ ? target_.closest<HTMLElement>("[data-rw-go]") : null;
    let isView = false, isLink = false;
    if (hit) {
      const a = Number(hit.dataset.rwGo);
      const k = mode === "ring" ? signedRank(a, wrapN(Math.round(target))) : wrapN(a - Math.round(target));
      if (k === 0) isView = true; else isLink = true;
    }
    cursorEl.classList.toggle("is-view", isView);
    cursorEl.classList.toggle("is-link", isLink);
  }
  function stepCursor() {
    cursor.raf = 0;
    if (!cursorEl) return;
    const lerp = reduced ? 1 : 0.18;
    cursor.x += (cursor.tx - cursor.x) * lerp;
    cursor.y += (cursor.ty - cursor.y) * lerp;
    cursorEl.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0)`;
    if (Math.abs(cursor.tx - cursor.x) > 0.2 || Math.abs(cursor.ty - cursor.y) > 0.2) cursor.raf = requestAnimationFrame(stepCursor);
  }
  function onCursorMove(e: PointerEvent) {
    if (!cursorEl || e.pointerType !== "mouse") return;
    const r = stage.getBoundingClientRect();
    cursor.tx = e.clientX - r.left;
    cursor.ty = e.clientY - r.top;
    if (!cursor.on) {
      cursor.on = true;
      cursor.x = cursor.tx;
      cursor.y = cursor.ty;
      cursorEl.classList.add("is-on");
    }
    updateCursorState(e.target as HTMLElement);
    if (!cursor.raf) cursor.raf = requestAnimationFrame(stepCursor);
  }
  dengar(stage, "pointerleave", () => {
    if (!cursorEl) return;
    cursor.on = false;
    cursorEl.classList.remove("is-on", "is-link", "is-view");
  });

  // ---- Muncul saat terlihat, loop hanya jalan saat terlihat ----
  section.classList.add("rw--js");
  let revealObs: IntersectionObserver | null = null;
  if (reduced) section.classList.add("is-revealed");
  else {
    revealObs = new IntersectionObserver((entri) => {
      if (entri.some((x) => x.isIntersecting)) {
        revealObs?.disconnect();
        requestAnimationFrame(() => requestAnimationFrame(() => section.classList.add("is-revealed")));
      }
    }, { threshold: 0, rootMargin: "0px 0px -22% 0px" });
    revealObs.observe(section);
  }

  const visObs = new IntersectionObserver((entri) => {
    const was = visible;
    visible = entri.some((x) => x.isIntersecting);
    if (visible && !was) {
      kick();
      if (playing) restartAutoplay();
    }
  }, { threshold: 0 });
  visObs.observe(section);

  dengar(window, "resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(measure, 120);
  }, { passive: true });
  const ro = new ResizeObserver(() => measure());
  ro.observe(stage);
  dengar(document, "visibilitychange", () => {
    if (!document.hidden) { kick(); if (playing) restartAutoplay(); }
  });

  // ---- Mulai ----
  measure();
  setIndex(0, true);
  section.style.setProperty("--rw-progress", (1 / n).toFixed(3));
  if (reduced) { setStill(true); renderAll(); } else kick();
  if (!reduced) play(true);

  return () => {
    bersih.forEach((f) => f());
    cancelAnimationFrame(raf);
    cancelAnimationFrame(cursor.raf);
    [autoTimer, zoomCloseTimer, toastTimer, resizeTimer].forEach((t) => clearTimeout(t));
    revealObs?.disconnect();
    visObs.disconnect();
    ro.disconnect();
    dockAllPickers();
    sheetHost?.remove();
    toast.remove();
    actors.innerHTML = "";
    lbStage.innerHTML = "";
    section.classList.remove("rw--js", "is-revealed", "rw--cursor", "rw--zoom", "is-playing", "is-dragging", "rw--still", "rw--picking");
  };
}
