/*
  interaksiHero.ts — port JavaScript dari referensi/1/index.html.

  Logikanya sama persis dengan aslinya (cincin berpegas, seret, Ring/Grid,
  tampilan fokus FLIP, titik belanja, struk, laci gaya, kursor ikut, toast, dll).
  Perubahan dari aslinya hanya:
  - teks bahasa Indonesia, harga Rupiah
  - gambar lokal (src/assets/img/hero)
  - elemen dicari di dalam Hero saja (atribut data-el), bukan seluruh dokumen
  - barang yang masuk tas juga dikirim ke KeranjangContext
  - mengembalikan fungsi `bersihkan` supaya React bisa melepas semua event/timer
*/
import { lookHeroTerapan } from "../../data/look";
import { formatRupiah } from "../../data/format";

export type BarangMasuk = { id: string; nama: string; harga: number; gambar: string; ukuran: string };

type Opsi = {
  jumlahAwal: number; // isi keranjang saat Hero dipasang (untuk angka "Tas (n)")
  tambahKeKeranjang: (barang: BarangMasuk) => void;
};

// Semua teks yang dibuat lewat JavaScript
const TEKS = {
  live: (n: number, nama: string) => `Look ${n}: ${nama}`,
  modelLabel: (n: string, nama: string) => `Look ${n}: ${nama}`,
  lacimeta: (jumlah: number, total: string) => `${jumlah} item · ${total}`,
  struklook: (n: string, nama: string) => `Look ${n} — ${nama}`,
  masukTas: "Masuk keranjang",
  diTas: "Sudah di keranjang",
  tambahKeTas: "Masukkan ke keranjang",
  ukuran: "Ukuran",
  toastSatu: "Masuk keranjang!",
  toastBanyak: "Satu look masuk keranjang!",
  pilihUkuran: "Pilih ukuran dulu, ya: ",
  roleCincin: "carousel",
  roleGrid: "grid look",
};

export function pasangHero(deck: HTMLElement, opsi: Opsi): () => void {
  // Daftar pembersih (event, timer, observer) yang dijalankan saat Hero dilepas
  const bersih: (() => void)[] = [];
  function dengar<K extends keyof HTMLElementEventMap>(
    el: EventTarget, jenis: K | string, fn: (e: any) => void, opsiEvent?: AddEventListenerOptions
  ) {
    el.addEventListener(jenis, fn, opsiEvent);
    bersih.push(() => el.removeEventListener(jenis, fn, opsiEvent));
  }
  const timerJam: number[] = [];

  // Data gaya dalam bentuk yang dipakai kode asli.
  // Isi produk tiap look bisa diatur admin (data/look.ts); foto model & posisi titik tetap.
  const LOOK_HERO = lookHeroTerapan();
  const LOOKS = LOOK_HERO.map((l) => ({
    name: l.nama,
    foot: l.kaki,
    img: l.gambar,
    tags: l.baju.map((b) => b.titik),
    items: l.baju.map((b) => ({ id: b.id, name: b.nama, kind: b.jenis, price: b.harga, sizes: b.ukuran, img: b.gambar })),
  }));

  const N = LOOKS.length;
  const STEP = (Math.PI * 2) / N;
  const STIFF = 95;
  const DAMP = 2 * Math.sqrt(STIFF);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const mod = (n: number, m: number) => ((n % m) + m) % m;
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const money = (v: number) => formatRupiah(Math.round(v));
  // Nama look berasal dari data yang bisa diubah admin: escape sebelum masuk innerHTML
  const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const wrapAngle = (a: number) => {
    a = (((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a <= -Math.PI ? a + Math.PI * 2 : a;
  };
  const shortest = (target: number, from: number) => mod(target - from + N / 2, N) - N / 2;

  // Cari elemen di dalam Hero lewat atribut data-el
  const $ = <T extends HTMLElement = HTMLElement>(nama: string) =>
    deck.querySelector(`[data-el="${nama}"]`) as T;
  const stage = $("stage");
  const loopRing = $("loopRing");
  const crowd = $("crowd");
  const labelsEl = $("labels");
  const live = $("live");
  const nowEl = $("now");
  const nowIdx = $("nowIdx");
  const nowTotal = $("nowTotal");
  const nowName = $("nowName");
  const autoBtn = $("auto");
  const piecesEl = $("pieces");
  const shopBtn = $("shop");
  const drawerBtn = $("drawerBtn");
  const drawerEl = $("drawer");
  const drawerClose = $("drawerClose");
  const drawerList = $("drawerList");
  const focusEl = $("focus");
  const focusStage = $("focusStage");
  const focusNum = $("focusNum");
  const focusName = $("focusName");
  const focusClose = $("focusClose");
  const slipEl = $("slip");
  const slipLook = $("slipLook");
  const linesEl = $("lines");
  const msgEl = $("msg");
  const sumSub = $("sumSub");
  const sumOff = $("sumOff");
  const sumTotal = $("sumTotal");
  const ctaBtn = $("cta");
  const toastEl = $("toast");
  const clockEl = $("clock");
  const qrEl = deck.querySelector('[data-el="qr"]') as SVGSVGElement;
  let followEl: HTMLElement | null = $("follow");

  // Status tiap item per gaya: sudah masuk tas? ukuran? ukuran sudah dipilih?
  const cart = LOOKS.map((l) =>
    l.items.map((it) => ({
      added: false,
      size: it.sizes.length > 1 ? it.sizes[1] : it.sizes[0], // default M / 41
      touched: it.sizes.length === 1,
    }))
  );
  let bagCount = opsi.jumlahAwal;

  let W = 0, H = 0, mobile = false, bottomPad = 120, topPad = 136, modelH = 560, w = 320, dragPx = 300;
  let pos = reduced ? 0 : -1.15; // mulai sedikit berputar -> putaran pembuka
  let goal = 0;
  let vel = 0;
  let active = -1;
  let visible = true;
  let dirty = true;
  let rafId = 0;
  let lastT = 0;
  let grid = false;
  let focusOpen = false;
  let drawerOpen = false;
  let focusModel: HTMLElement | null = null;
  let focusCloseTimer = 0;
  let animTimer = 0;
  let toastTimer = 0;
  let autoTimer = 0;
  let autoplay = !reduced;
  let slipHover = false;
  let wheelSum = 0;
  let wheelLock = 0;
  let dragEnd = 0;

  type Body = { el: HTMLElement; fig: HTMLElement; hit: HTMLButtonElement; op: string; flt: string };
  const bodies: Body[] = [];
  const labels: HTMLElement[] = [];
  const drawerItems: HTMLElement[] = [];

  // ---- Bangun model, label grid, dan item laci ----
  for (let i = 0; i < N; i++) {
    const l = LOOKS[i];
    const el = document.createElement("div");
    el.className = "model";
    el.style.setProperty("--foot", String(l.foot));

    const fig = document.createElement("div");
    fig.className = "model__fig";

    const shadow = document.createElement("span");
    shadow.className = "model__shadow";
    shadow.setAttribute("aria-hidden", "true");

    const img = document.createElement("img");
    img.className = "model__pic";
    img.src = l.img;
    img.alt = l.name;
    img.draggable = false;
    img.decoding = "async";
    if (i === 0) img.setAttribute("fetchpriority", "high");

    const hit = document.createElement("button");
    hit.className = "model__hit";
    hit.type = "button";
    hit.tabIndex = -1;
    hit.dataset.i = String(i);
    hit.setAttribute("aria-label", TEKS.modelLabel(pad(i + 1), l.name));

    fig.append(shadow, img, hit);
    el.appendChild(fig);
    crowd.appendChild(el);
    bodies.push({ el, fig, hit, op: "", flt: "" });

    const lbl = document.createElement("span");
    lbl.className = "deck__label cap";
    lbl.style.setProperty("--i", String(i));
    lbl.textContent = `${pad(i + 1)}  ${l.name}`;
    labelsEl.appendChild(lbl);
    labels.push(lbl);

    const li = document.createElement("li");
    li.style.setProperty("--i", String(i));
    const dBtn = document.createElement("button");
    dBtn.className = "drawer__item";
    dBtn.type = "button";
    dBtn.dataset.i = String(i);
    const sub = l.items.reduce((s, it) => s + it.price, 0);
    dBtn.innerHTML = `<span class="cap">${pad(i + 1)}</span><span class="drawer__name">${esc(l.name)}</span><span class="drawer__meta cap">${TEKS.lacimeta(l.items.length, money(sub))}</span>`;
    li.appendChild(dBtn);
    drawerList.appendChild(li);
    drawerItems.push(dBtn);
  }

  // ---- QR dekoratif 25x25 (selalu sama karena seed tetap) ----
  (function drawQR() {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const cells: string[] = [];
    const addFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          if (border || core) cells.push(`M${ox + x} ${oy + y}h1v1h-1z`);
        }
      }
    };
    addFinder(0, 0);
    addFinder(18, 0);
    addFinder(0, 18);
    for (let y = 0; y < 25; y++) {
      for (let x = 0; x < 25; x++) {
        if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) continue;
        if (rnd() > 0.52) cells.push(`M${x} ${y}h1v1h-1z`);
      }
    }
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("fill", "currentColor");
    p.setAttribute("d", cells.join(""));
    qrEl.appendChild(p);
  })();

  // ---- Jam live (diperbarui tepat di pergantian menit) ----
  (function startClock() {
    const fmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
    const update = () => {
      clockEl.textContent = fmt.format(new Date());
      timerJam[0] = window.setTimeout(update, 60000 - (Date.now() % 60000) + 50);
    };
    update();
  })();
  bersih.push(() => clearTimeout(timerJam[0]));

  // ---- Kursor ikut (hanya mouse) ----
  let followHoverTarget: HTMLElement | null = null;
  let fx = 0, fy = 0, ftx = 0, fty = 0, fShown = false, fRaf = 0;
  if (fine && followEl) {
    deck.classList.add("has-follow");
  } else if (followEl) {
    followEl.remove();
    followEl = null;
  }

  function updateFollowState() {
    if (!followEl) return;
    const hit = !drag.active && !focusOpen ? followHoverTarget && (followHoverTarget.closest(".model__hit") as HTMLElement | null) : null;
    let isView = false;
    let isLink = false;
    if (hit) {
      const i = Number(hit.dataset.i);
      if (grid || shortest(i, Math.round(goal)) === 0) isView = true;
      else isLink = true;
    }
    const isPin = focusOpen && Boolean(followHoverTarget && followHoverTarget.closest(".tag, .focus__close"));
    followEl.classList.toggle("is-view", isView);
    followEl.classList.toggle("is-link", isLink);
    followEl.classList.toggle("is-pin", isPin);
  }

  function followTick() {
    fRaf = 0;
    if (!followEl || !fShown) return;
    const lerp = reduced ? 1 : 0.18;
    fx += (ftx - fx) * lerp;
    fy += (fty - fy) * lerp;
    followEl.style.transform = `translate3d(${fx.toFixed(1)}px,${fy.toFixed(1)}px,0)`;
    if (Math.abs(ftx - fx) >= 0.4 || Math.abs(fty - fy) >= 0.4) {
      fRaf = requestAnimationFrame(followTick);
    }
  }

  function onFollowMove(e: PointerEvent) {
    if (!followEl || e.pointerType !== "mouse") return;
    const r = stage.getBoundingClientRect();
    ftx = e.clientX - r.left;
    fty = e.clientY - r.top;
    followHoverTarget = e.target as HTMLElement;
    if (!fShown) {
      fShown = true;
      fx = ftx;
      fy = fty;
      followEl.style.transform = `translate3d(${fx.toFixed(1)}px,${fy.toFixed(1)}px,0)`;
      followEl.classList.add("is-on");
    }
    updateFollowState();
    if (!fRaf) fRaf = requestAnimationFrame(followTick);
  }

  // ---- Penempatan satu model ----
  function place(b: Body, x: number, y: number, s: number, op: number, blur: number, z: number) {
    if (x + (w * s) / 2 < -4 || x - (w * s) / 2 > W + 4) op = 0;
    b.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y - H).toFixed(1)}px,0) translateX(-50%) scale(${s.toFixed(4)})`;
    const opStr = op.toFixed(3);
    if (b.op !== opStr) {
      b.op = opStr;
      b.el.style.opacity = opStr;
      b.el.style.visibility = op < 0.01 ? "hidden" : "";
      b.el.style.pointerEvents = op < 0.5 ? "none" : "";
    }
    const flt = blur > 0.05 ? `blur(${blur.toFixed(1)}px)` : "";
    b.flt = flt;
    b.el.style.filter = flt;
    b.el.style.zIndex = String(z);
  }

  // ---- Tata letak cincin ----
  function layoutRing() {
    if (grid) return;
    const cx = W * 0.5;
    const cy = topPad + (H - topPad - bottomPad) * 0.5 + 6;
    const ry = (H - topPad - bottomPad) * (mobile ? 0.34 : 0.37);
    const rx = Math.min(W * (mobile ? 0.3 : 0.28), ry * (mobile ? 1.15 : 1.7));
    const frontH = H * (mobile ? 0.19 : 0.255);
    const front = frontH / modelH;

    stage.style.setProperty("--loop-y", (cy - frontH * 0.5 - 6).toFixed(1) + "px");
    stage.style.setProperty("--ring-y", cy.toFixed(1) + "px");
    loopRing.style.width = (2 * rx).toFixed(1) + "px";
    loopRing.style.height = (2 * ry).toFixed(1) + "px";

    for (let i = 0; i < N; i++) {
      const a = wrapAngle((i - pos) * STEP);
      const depth = (1 + Math.cos(a)) / 2; // 1 = depan, 0 = belakang
      const dist = Math.abs(a) / STEP;
      const near = clamp(1 - dist, 0, 1);
      const s = front * (0.5 + 0.5 * depth) * (1 + 0.14 * near);
      const x = cx + rx * Math.sin(a);
      const y = cy + ry * Math.cos(a) + modelH * s * 0.08;
      const blur = Math.max(0, (1 - depth) * 2.2 - 0.3);
      const z = Math.round(depth * 1000) + 10;
      place(bodies[i], x, y, s, 1, blur, z);
    }
  }

  // ---- Tata letak grid 3x3 ----
  function layoutGrid() {
    const top = mobile ? 72 : 80;
    const rowH = (H - (mobile ? 104 : 96) - top) / 3;
    const colW = W / 3;
    const s = Math.min(rowH - 40, ((colW * 7) / 4) * 0.92) / modelH;
    for (let i = 0; i < N; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = colW * (col + 0.5);
      const y = top + rowH * (row + 1) - 32;
      place(bodies[i], x, y, s, 1, 0, 10 + row);
      labels[i].style.transform = `translate3d(${x.toFixed(1)}px,${(y + 12).toFixed(1)}px,0) translateX(-50%)`;
    }
  }

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    mobile = innerWidth < 810;
    bottomPad = mobile ? 168 : 120;
    topPad = 136;
    modelH = Math.max(200, Math.round((H - bottomPad - 18 - topPad) / 1.12));
    stage.style.setProperty("--model-h", modelH + "px");
    w = (modelH * 4) / 7;
    dragPx = Math.max(mobile ? 90 : 120, W * 0.3);
    if (grid) layoutGrid();
    dirty = true;
    kick();
  }

  // ---- Loop animasi pegas ----
  function kick() {
    if (!rafId && visible) {
      lastT = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(t: number) {
    rafId = 0;
    if (!visible) return;
    const dt = lastT ? Math.min(0.034, (t - lastT) / 1000) : 1 / 60;
    lastT = t;

    let moving = false;
    if (reduced) {
      pos = goal;
      vel = 0;
    } else if (!drag.active) {
      const h = dt / 3;
      for (let s = 0; s < 3; s++) {
        const acc = -STIFF * (pos - goal) - DAMP * vel;
        vel += acc * h;
        pos += vel * h;
      }
      if (Math.abs(pos - goal) <= 5e-4 && Math.abs(vel) <= 5e-4) {
        pos = goal;
        vel = 0;
      } else {
        moving = true;
      }
    }

    if (moving || dirty || drag.active) {
      if (!grid) layoutRing();
      dirty = false;
    }

    deck.classList.toggle("is-moving", moving || drag.active);
    if (moving || drag.active) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // ---- Toast ----
  function showToast(txt: string) {
    toastEl.textContent = txt;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-on"), 2500);
  }

  // ---- Putar otomatis ----
  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!autoplay) return;
    autoTimer = window.setTimeout(() => {
      if (!autoplay) return;
      if (visible && !drag.active && !document.hidden && !slipHover && !focusOpen && !grid && !drawerOpen) {
        next();
      } else {
        scheduleAuto();
      }
    }, 5000);
  }

  function setAutoplay(on: boolean) {
    autoplay = on;
    deck.classList.toggle("is-playing", on);
    autoBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) scheduleAuto();
    else clearTimeout(autoTimer);
  }

  function stopAuto() {
    if (autoplay) setAutoplay(false);
  }

  // ---- Pil item di dock ----
  function renderPieces(quiet: boolean) {
    const l = LOOKS[active];
    piecesEl.innerHTML = "";
    for (let k = 0; k < l.items.length; k++) {
      const it = l.items[k];
      const li = document.createElement("li");
      li.style.setProperty("--i", String(k + 1));
      const btn = document.createElement("button");
      btn.className = "piece";
      btn.type = "button";
      btn.dataset.p = String(k + 1);
      btn.setAttribute("aria-label", `${it.name}, ${money(it.price)}`);

      const imgBox = document.createElement("span");
      imgBox.className = "piece__img";
      const cell = document.createElement("span");
      cell.style.backgroundImage = `url('${it.img}')`;
      imgBox.appendChild(cell);

      const text = document.createElement("span");
      text.className = "piece__text";
      const nm = document.createElement("span");
      nm.className = "piece__name";
      nm.textContent = it.name;
      const pr = document.createElement("span");
      pr.className = "piece__price";
      pr.textContent = money(it.price);
      text.append(nm, pr);

      btn.append(imgBox, text);
      li.appendChild(btn);
      piecesEl.appendChild(li);
    }
    piecesEl.classList.remove("is-in");
    if (!quiet && !reduced) {
      void piecesEl.offsetWidth; // paksa reflow agar animasi diulang
      piecesEl.classList.add("is-in");
    }
  }

  // ---- Struk ----
  function updateSlipComplete() {
    const complete = cart[active].every((st) => st.added);
    slipEl.classList.toggle("is-complete", complete);
  }

  function renderSlip() {
    const l = LOOKS[active];
    const stList = cart[active];
    slipLook.textContent = TEKS.struklook(pad(active + 1), l.name);
    linesEl.innerHTML = "";
    let sub = 0;

    for (let k = 0; k < l.items.length; k++) {
      const it = l.items[k];
      const st = stList[k];
      sub += it.price;

      const li = document.createElement("li");
      li.className = "line" + (st.added ? " is-added" : "");
      li.dataset.p = String(k + 1);

      const nm = document.createElement("span");
      nm.className = "line__name";
      nm.textContent = it.name;

      const pr = document.createElement("span");
      pr.className = "line__price";
      pr.textContent = money(it.price);

      const kd = document.createElement("span");
      kd.className = "line__kind cap";
      kd.textContent = it.kind;

      const add = document.createElement("button");
      add.className = "line__add";
      add.type = "button";
      add.setAttribute("aria-expanded", "false");
      add.setAttribute("aria-label", `${st.added ? TEKS.diTas : TEKS.tambahKeTas}: ${it.name}`);

      li.append(nm, pr, kd, add);

      if (it.sizes.length > 1) {
        const pick = document.createElement("div");
        pick.className = "pick";
        const sizes = document.createElement("div");
        sizes.className = "pick__sizes";
        sizes.setAttribute("role", "group");
        sizes.setAttribute("aria-label", TEKS.ukuran);
        for (const sz of it.sizes) {
          const sb = document.createElement("button");
          sb.className = "size";
          sb.type = "button";
          sb.dataset.s = sz;
          sb.setAttribute("aria-pressed", sz === st.size ? "true" : "false");
          sb.textContent = sz;
          sizes.appendChild(sb);
        }
        const ok = document.createElement("button");
        ok.className = "pick__ok";
        ok.type = "button";
        ok.textContent = TEKS.masukTas;
        pick.append(sizes, ok);
        li.appendChild(pick);
      }

      linesEl.appendChild(li);
    }

    sumSub.textContent = money(sub);
    sumOff.textContent = "−" + money(sub * 0.1);
    sumTotal.textContent = money(sub * 0.9);
    msgEl.textContent = "";
    updateSlipComplete();
  }

  function addToBag(ks: number[]) {
    if (!ks.length) return;
    const l = LOOKS[active];
    const stList = cart[active];
    for (const k of ks) {
      stList[k].added = true;
      const it = l.items[k];
      // Kirim ke keranjang aplikasi (navbar & halaman Keranjang)
      opsi.tambahKeKeranjang({ id: it.id, nama: it.name, harga: it.price, gambar: it.img, ukuran: stList[k].size });
      const line = linesEl.querySelector(`.line[data-p="${k + 1}"]`);
      if (line) {
        line.classList.add("is-added");
        line.classList.remove("is-picking");
        const btn = line.querySelector(".line__add");
        if (btn) {
          btn.setAttribute("aria-expanded", "false");
          btn.setAttribute("aria-label", `${TEKS.diTas}: ${it.name}`);
        }
      }
    }
    bagCount += ks.length;
    deck.querySelectorAll<HTMLElement>("[data-tally]").forEach((el) => {
      el.textContent = String(bagCount);
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
    });
    showToast(ks.length > 1 ? TEKS.toastBanyak : TEKS.toastSatu);
    updateSlipComplete();
  }

  // ---- Sorot: titik <-> baris struk ----
  function fitTip(tag: HTMLElement) {
    const tip = tag.querySelector<HTMLElement>(".tag__tip");
    if (!tip) return;
    tag.classList.remove("is-flip", "is-below");
    tip.style.setProperty("--dx", "0px");
    const sr = focusStage.getBoundingClientRect();
    const tr = tag.getBoundingClientRect();
    const tipW = tip.offsetWidth;
    if (tr.right + tipW <= sr.right - 8) return;
    if (tr.left - tipW >= sr.left + 8) {
      tag.classList.add("is-flip");
      return;
    }
    tag.classList.add("is-below");
    const half = Math.min(tipW, sr.width - 16) / 2;
    const cx = tr.left + tr.width / 2;
    const clamped = clamp(cx, sr.left + 8 + half, sr.right - 8 - half);
    tip.style.setProperty("--dx", Math.round(clamped - cx) + "px");
  }

  function setHot(p: number, scroll = false) {
    focusEl.querySelectorAll(".tag.is-hot").forEach((t) => t.classList.remove("is-hot"));
    linesEl.querySelectorAll(".line.is-hot").forEach((l) => l.classList.remove("is-hot"));
    if (!p) return;
    const tag = focusEl.querySelector<HTMLElement>(`.tag[data-p="${p}"]`);
    if (tag) {
      fitTip(tag);
      tag.classList.add("is-hot");
    }
    const line = linesEl.querySelector(`.line[data-p="${p}"]`);
    if (line) {
      line.classList.add("is-hot");
      if (scroll) line.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    }
  }

  // ---- Gaya aktif ----
  function setActive(i: number, quiet = false) {
    i = mod(i, N);
    if (i === active) return;
    active = i;
    const l = LOOKS[i];

    for (let j = 0; j < N; j++) {
      bodies[j].hit.tabIndex = j === i ? 0 : -1;
      drawerItems[j].setAttribute("aria-current", j === i ? "true" : "false");
      labels[j].classList.toggle("is-on", j === i);
    }

    nowIdx.textContent = pad(i + 1);
    nowName.textContent = l.name;

    if (!quiet) {
      live.textContent = TEKS.live(i + 1, l.name);
      if (!reduced) {
        stage.classList.remove("is-glint");
        void stage.offsetWidth;
        stage.classList.add("is-glint");

        nowEl.classList.remove("is-swap");
        void nowEl.offsetWidth;
        nowEl.classList.add("is-swap");
      }
      if (focusOpen) closeFocus();
    }

    renderSlip();
    renderPieces(quiet);
    scheduleAuto();
  }

  function goTo(g: number) {
    goal = g;
    setActive(mod(Math.round(g), N));
    kick();
  }
  function next() { goTo(Math.round(goal) + 1); }
  function prev() { goTo(Math.round(goal) - 1); }
  function jumpTo(i: number) { goTo(Math.round(goal) + shortest(i, active)); }

  // ---- Mode Grid ----
  function setGrid(on: boolean) {
    if (on === grid || focusOpen) return;
    stopAuto();
    grid = on;
    clearTimeout(animTimer);
    for (let i = 0; i < N; i++) {
      // Model depan bergerak duluan, model belakang belakangan
      const ringIdx = Math.round((Math.abs(wrapAngle((i - pos) * STEP)) / Math.PI) * 4);
      bodies[i].el.style.setProperty("--d", (ringIdx * (on ? 0.32 : 0.24)).toFixed(2) + "s");
    }
    deck.classList.add("is-anim");
    animTimer = window.setTimeout(() => deck.classList.remove("is-anim"), reduced ? 0 : 1700);
    deck.classList.toggle("is-grid", on);
    deck.querySelectorAll<HTMLElement>(".deck__vbtn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.v === (on ? "grid" : "ring") ? "true" : "false");
    });
    stage.setAttribute("aria-roledescription", on ? TEKS.roleGrid : TEKS.roleCincin);
    if (on) {
      layoutGrid();
    } else {
      for (const b of bodies) {
        b.op = "";
        b.flt = "";
      }
      dirty = true;
      layoutRing();
    }
    updateFollowState();
  }

  // ---- Laci daftar gaya ----
  function setDrawer(open: boolean) {
    if (open === drawerOpen) return;
    drawerOpen = open;
    deck.classList.toggle("is-drawer", open);
    drawerEl.setAttribute("aria-hidden", open ? "false" : "true");
    drawerBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      stopAuto();
      if (focusOpen) closeFocus();
      drawerItems[active].focus({ preventScroll: true });
    } else if (drawerEl.contains(document.activeElement)) {
      drawerBtn.focus({ preventScroll: true });
    }
  }

  // ---- Tampilan fokus (animasi FLIP) ----
  function openFocus() {
    if (focusOpen) return;
    stopAuto();
    setHot(0);
    if (drawerOpen) setDrawer(false);

    clearTimeout(focusCloseTimer);
    if (focusModel) {
      focusModel.remove();
      focusModel = null;
    }

    const l = LOOKS[active];
    const srcEl = bodies[mod(Math.round(goal), N)].fig;
    const src = srcEl.getBoundingClientRect(); // posisi model kecil di cincin

    focusNum.textContent = pad(active + 1) + ".";
    focusName.textContent = l.name;

    const rect = focusStage.getBoundingClientRect();
    const h = Math.max(160, Math.min(rect.height, rect.width / (4 / 7)));

    const fm = document.createElement("div");
    fm.className = "focus__model";
    fm.style.setProperty("--model-h", h + "px");
    fm.style.setProperty("--foot", String(l.foot));

    const fig = document.createElement("div");
    fig.className = "model__fig";

    const shadow = document.createElement("span");
    shadow.className = "model__shadow";
    shadow.setAttribute("aria-hidden", "true");

    const img = document.createElement("img");
    img.className = "model__pic";
    img.src = l.img;
    img.alt = l.name;
    img.draggable = false;
    img.decoding = "async";

    const tags = document.createElement("div");
    tags.className = "tags";
    for (let k = 0; k < l.items.length; k++) {
      const it = l.items[k];
      const [tx, ty] = l.tags[k];
      const tag = document.createElement("button");
      tag.className = "tag";
      tag.type = "button";
      tag.dataset.p = String(k + 1);
      tag.style.left = tx + "%";
      tag.style.top = ty + "%";
      tag.style.setProperty("--pi", String(k + 1));
      tag.setAttribute("aria-label", `${pad(k + 1)}: ${it.name}, ${money(it.price)}`);
      tag.innerHTML = `<span class="dotnum">${pad(k + 1)}</span><span class="tag__tip"><b>${it.name}</b><span>${money(it.price)}</span></span>`;
      tags.appendChild(tag);
    }

    fig.append(shadow, img, tags);
    fm.appendChild(fig);
    focusStage.appendChild(fm);
    focusModel = fm;

    focusOpen = true;
    deck.classList.add("is-focus");
    focusEl.setAttribute("aria-hidden", "false");
    slipEl.setAttribute("aria-hidden", "false");

    if (!reduced) {
      // FLIP: mulai dari ukuran & posisi model kecil, lalu animasikan ke ukuran besar
      const dst = fm.getBoundingClientRect();
      fm.style.transition = "none";
      fm.style.transform = `translate3d(${(src.left - dst.left).toFixed(1)}px,${(src.bottom - dst.bottom).toFixed(1)}px,0) scale(${(src.height / dst.height).toFixed(4)})`;
      void fm.offsetWidth;
      fm.style.transition = "";
      fm.style.transform = "";
    }

    updateFollowState();
    focusClose.focus({ preventScroll: true });
  }

  function closeFocus() {
    if (!focusOpen) return;
    focusOpen = false;
    setHot(0);

    const fm = focusModel;
    focusModel = null;
    if (fm && !reduced) {
      // FLIP balik: mengecil ke posisi model di cincin/grid
      const dstEl = bodies[mod(Math.round(goal), N)].fig;
      const dst = dstEl.getBoundingClientRect();
      fm.style.transition = "none";
      fm.style.transform = "";
      const base = fm.getBoundingClientRect();
      void fm.offsetWidth;
      fm.style.transition = "";
      fm.style.transform = `translate3d(${(dst.left - base.left).toFixed(1)}px,${(dst.bottom - base.bottom).toFixed(1)}px,0) scale(${(dst.height / base.height).toFixed(4)})`;
    }

    deck.classList.remove("is-focus");
    focusEl.setAttribute("aria-hidden", "true");
    slipEl.setAttribute("aria-hidden", "true");

    if (fm) {
      focusCloseTimer = window.setTimeout(() => fm.remove(), reduced ? 0 : 950);
    }

    if (focusEl.contains(document.activeElement) || slipEl.contains(document.activeElement)) {
      stage.focus({ preventScroll: true });
    }
    updateFollowState();
  }

  // ---- Seret / lempar ----
  const drag = {
    down: false,
    active: false,
    id: -1,
    x0: 0,
    y0: 0,
    startGoal: 0,
    trail: [] as { x: number; t: number }[],
  };

  dengar(stage, "pointerdown", (e: PointerEvent) => {
    if (focusOpen || grid) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.down = true;
    drag.active = false;
    drag.id = e.pointerId;
    drag.x0 = e.clientX;
    drag.y0 = e.clientY;
    drag.startGoal = goal;
    drag.trail = [{ x: e.clientX, t: performance.now() }];
  });

  dengar(stage, "pointermove", (e: PointerEvent) => {
    onFollowMove(e);
    if (!drag.down || e.pointerId !== drag.id) return;
    if (e.pointerType === "mouse" && (e.buttons & 1) === 0) {
      finishDrag(e);
      return;
    }
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      // Geser vertikal = scroll halaman; horizontal = putar cincin
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.down = false;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        drag.active = true;
        deck.classList.remove("is-anim");
        deck.classList.add("is-dragging");
        try { stage.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
        stopAuto();
        updateFollowState();
      } else {
        return;
      }
    }
    const now = performance.now();
    drag.trail.push({ x: e.clientX, t: now });
    if (drag.trail.length > 6) drag.trail.shift();
    goal = drag.startGoal - dx / dragPx;
    setActive(mod(Math.round(goal), N));
    kick();
  });

  function finishDrag(e: PointerEvent) {
    if (!drag.down || e.pointerId !== drag.id) return;
    const wasActive = drag.active;
    const dx = e.clientX - drag.x0;
    drag.down = false;
    drag.active = false;
    if (!wasActive) return;

    deck.classList.remove("is-dragging");
    try { stage.releasePointerCapture(e.pointerId); } catch { /* abaikan */ }

    const first = drag.trail[0];
    const last = drag.trail[drag.trail.length - 1];
    const dt = last && first ? last.t - first.t : 0;
    const v = dt > 0 ? (last.x - first.x) / dt : 0;
    const base = Math.round(drag.startGoal);
    let target: number;

    if (mobile) {
      // HP: satu usapan = tepat satu gaya
      target = Math.abs(dx) > 30 || Math.abs(v) > 0.3 ? base + (dx < 0 ? 1 : -1) : base;
    } else {
      // Desktop: lemparan cepat bisa lewat sampai 2 gaya
      target = Math.round(goal - (v * 160) / dragPx);
      if (target === base && Math.abs(v) > 0.3) target = base + (v < 0 ? 1 : -1);
      target = clamp(target, base - 2, base + 2);
    }

    goTo(target);
    dragEnd = performance.now();
    updateFollowState();
  }

  dengar(stage, "pointerup", finishDrag);
  dengar(stage, "pointercancel", finishDrag);
  dengar(stage, "pointerleave", () => {
    if (!followEl) return;
    fShown = false;
    followHoverTarget = null;
    followEl.classList.remove("is-on", "is-view", "is-link", "is-pin");
  });

  dengar(focusStage, "pointermove", onFollowMove);

  // ---- Klik di panggung ----
  dengar(stage, "click", (e: MouseEvent) => {
    if (performance.now() - dragEnd < 60) return; // klik sisa seret
    const hit = (e.target as HTMLElement).closest<HTMLElement>(".model__hit");
    if (!hit) return;
    const i = Number(hit.dataset.i);
    if (grid) {
      goal = pos = i;
      vel = 0;
      setActive(i);
      openFocus();
    } else {
      const d = shortest(i, Math.round(goal));
      if (d === 0) {
        openFocus(); // model terdepan -> buka
      } else {
        stopAuto();
        goTo(Math.round(goal) + d); // model lain -> putar ke depan
      }
    }
  });

  // ---- Scroll horizontal (trackpad) ----
  dengar(stage, "wheel", (e: WheelEvent) => {
    if (focusOpen || grid) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock) return;
    wheelSum += e.deltaX;
    if (Math.abs(wheelSum) > 45) {
      stopAuto();
      if (wheelSum > 0) next();
      else prev();
      wheelSum = 0;
      wheelLock = now + 520;
    }
  }, { passive: false });

  // ---- Keyboard ----
  dengar(stage, "keydown", (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stopAuto();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stopAuto();
      prev();
    } else if (grid && e.key === "ArrowDown") {
      e.preventDefault();
      stopAuto();
      jumpTo(active + 3);
    } else if (grid && e.key === "ArrowUp") {
      e.preventDefault();
      stopAuto();
      jumpTo(active - 3);
    } else if (e.key === "Enter" && !focusOpen) {
      e.preventDefault();
      if (grid) {
        goal = pos = active;
        vel = 0;
      }
      openFocus();
    }
  });

  dengar(document, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (focusOpen) closeFocus();
      else if (drawerOpen) setDrawer(false);
    }
  });

  // ---- Kontrol dock ----
  dengar(autoBtn, "click", () => setAutoplay(!autoplay));
  dengar(shopBtn, "click", openFocus);
  dengar(piecesEl, "click", (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>(".piece");
    if (!btn) return;
    const p = Number(btn.dataset.p);
    openFocus();
    setHot(p, true);
  });

  // ---- Tombol Cincin / Grid ----
  deck.querySelectorAll<HTMLElement>(".deck__vbtn").forEach((btn) => {
    dengar(btn, "click", () => setGrid(btn.dataset.v === "grid"));
  });

  // ---- Laci ----
  dengar(drawerBtn, "click", () => setDrawer(!drawerOpen));
  dengar(drawerClose, "click", () => setDrawer(false));
  dengar(drawerList, "click", (e: MouseEvent) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>(".drawer__item");
    if (!item) return;
    stopAuto();
    jumpTo(Number(item.dataset.i));
    setDrawer(false);
  });

  // ---- Tampilan fokus ----
  dengar(focusClose, "click", closeFocus);
  dengar(focusStage, "click", (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const tag = t.closest<HTMLElement>(".tag");
    if (tag) {
      setHot(Number(tag.dataset.p), true);
      return;
    }
    if (!t.closest(".model__fig")) closeFocus(); // klik di luar model = tutup
  });
  dengar(focusStage, "pointerover", (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const tag = (e.target as HTMLElement).closest<HTMLElement>(".tag");
    if (tag) setHot(Number(tag.dataset.p));
  });
  dengar(focusStage, "focusin", (e: FocusEvent) => {
    const tag = (e.target as HTMLElement).closest<HTMLElement>(".tag");
    if (tag) setHot(Number(tag.dataset.p));
  });

  // ---- Struk ----
  dengar(slipEl, "pointerenter", (e: PointerEvent) => {
    if (e.pointerType === "mouse") slipHover = true;
  });
  dengar(slipEl, "pointerleave", () => {
    slipHover = false;
  });
  dengar(linesEl, "pointerover", (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const line = (e.target as HTMLElement).closest<HTMLElement>(".line");
    if (line) setHot(Number(line.dataset.p));
  });
  dengar(linesEl, "pointerleave", () => setHot(0));

  dengar(linesEl, "click", (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const line = t.closest<HTMLElement>(".line");
    if (!line) return;
    stopAuto();
    const k = Number(line.dataset.p) - 1;
    const it = LOOKS[active].items[k];
    const st = cart[active][k];

    if (t.closest(".line__add")) {
      if (st.added) return;
      if (it.sizes.length === 1) {
        addToBag([k]);
      } else {
        const opening = !line.classList.contains("is-picking");
        line.classList.toggle("is-picking", opening);
        line.querySelector(".line__add")!.setAttribute("aria-expanded", opening ? "true" : "false");
      }
      return;
    }

    const szBtn = t.closest<HTMLElement>(".size");
    if (szBtn) {
      st.size = szBtn.dataset.s!;
      st.touched = true;
      line.querySelectorAll(".size").forEach((b) => {
        b.setAttribute("aria-pressed", b === szBtn ? "true" : "false");
      });
      return;
    }

    if (t.closest(".pick__ok")) {
      st.touched = true;
      addToBag([k]);
    }
  });

  dengar(ctaBtn, "click", () => {
    const stList = cart[active];
    if (stList.every((st) => st.added)) return;
    stopAuto();
    const l = LOOKS[active];
    const ready: number[] = [];
    const need: number[] = [];
    for (let k = 0; k < stList.length; k++) {
      if (stList[k].added) continue;
      if (stList[k].touched) ready.push(k);
      else need.push(k);
    }
    if (ready.length) addToBag(ready);
    if (need.length) {
      const openLimit = mobile ? 1 : need.length;
      for (let i = 0; i < openLimit; i++) {
        const line = linesEl.querySelector(`.line[data-p="${need[i] + 1}"]`);
        if (line) {
          line.classList.add("is-picking");
          const btn = line.querySelector(".line__add");
          if (btn) btn.setAttribute("aria-expanded", "true");
        }
      }
      msgEl.textContent = TEKS.pilihUkuran + need.map((k) => l.items[k].name).join(", ");
    } else {
      msgEl.textContent = "";
    }
  });

  // Link dekoratif (href="#") tidak melompat
  deck.querySelectorAll('a[href="#"]').forEach((a) => {
    dengar(a, "click", (e: Event) => e.preventDefault());
  });

  // ---- Observer ----
  const ro = new ResizeObserver(measure);
  ro.observe(stage);
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) kick();
  });
  io.observe(stage);
  dengar(document, "visibilitychange", () => {
    if (!document.hidden) {
      kick();
      scheduleAuto();
    }
  });

  // ---- Mulai ----
  nowTotal.textContent = pad(N);
  deck.querySelectorAll<HTMLElement>("[data-tally]").forEach((el) => (el.textContent = String(bagCount)));
  measure();
  setActive(0, true);
  setAutoplay(autoplay);
  kick();

  // ---- Bersihkan saat Hero dilepas ----
  return () => {
    bersih.forEach((f) => f());
    ro.disconnect();
    io.disconnect();
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(fRaf);
    [focusCloseTimer, animTimer, toastTimer, autoTimer].forEach((t) => clearTimeout(t));
    // Hapus elemen yang dibuat JavaScript, supaya pemasangan ulang (StrictMode) tidak dobel
    crowd.innerHTML = "";
    labelsEl.innerHTML = "";
    drawerList.innerHTML = "";
    piecesEl.innerHTML = "";
    linesEl.innerHTML = "";
    focusStage.innerHTML = "";
    qrEl.innerHTML = "";
    deck.classList.remove("has-follow", "is-focus", "is-grid", "is-drawer", "is-anim", "is-moving", "is-dragging", "is-playing");
  };
}
