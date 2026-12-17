/*
  interaksiGantungan.ts — rel gantungan baju (port JavaScript referensi/2 "The Rail"),
  dibuat umum supaya dipakai beberapa section dengan data berbeda
  (Gantungan Wanita dan Rel Streetwear).

  Dipertahankan dari aslinya: rel melengkung (SVG), baju dengan fisika ayunan,
  tetangga menyingkir, baju berputar samping -> depan (3D), seret + lempar,
  quick-view dengan animasi terbang (FLIP) + tab Depan/Belakang + ukuran,
  "masuk keranjang" dengan baju terbang ke ikon tas, laci keranjang (ubah jumlah, hapus),
  pencarian, animasi pembuka, progress bar.

  Dua mode:
  - "hover"  : baju berputar menghadap depan saat disorot mouse (seperti zip 2)
  - "tengah" : baju berputar menghadap depan perlahan saat mendekati tengah layar (Rel Streetwear)
  Varian rel: "lengkung" (zip 2) atau "lurus" (Section Tas, rel datar dengan penjepit di ujung).
  Opsi `awal`: satu barang "terpilih" yang tetap menghadap depan sampai barang lain disorot.

  Yang diubah dari aslinya:
  - scroll vertikal halaman TIDAK dibajak. Section di-pin dengan GSAP ScrollTrigger,
    dan scroll halaman selama pin menggerakkan rel.
  - keranjang memakai KeranjangContext (satu keranjang untuk seluruh toko)
  - gambar tiap tampak boleh dari lembar sprite atau foto terpisah (lihat tipe Tampak)
  - teks Indonesia, harga Rupiah, gambar lokal, warna/font tema
*/
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { stokUkuran, type ItemGantungan, type Tampak } from "../../data/produk";
import { formatRupiah, hargaRingkas } from "../../data/format";
import { cocok, normalisasi } from "../../data/cari";
import type { ItemKeranjang } from "../../context/KeranjangContext";

gsap.registerPlugin(ScrollTrigger);

type Opsi = {
  produk: ItemGantungan[];
  urutan: number[]; // urutan baju di rel (indeks ke `produk`)
  mode: "hover" | "tengah";
  rel?: "lengkung" | "lurus";
  awal?: number; // barang terpilih di awal (sorotan menetap, tidak hilang saat mouse pergi)
  tautan?: "geser" | "buka"; // tombol bawah: geser rel, atau buka quick-view barang terpilih
  keCheckout: () => void; // pindah ke halaman Checkout (diberikan React Router)
  tambah: (item: Omit<ItemKeranjang, "jumlah">) => void;
  sisaStok: (id: string, ukuran: string) => number; // stok dikurangi yang sudah di keranjang
  ubahJumlah: (id: string, ukuran: string, selisih: number) => void;
  hapus: (id: string, ukuran: string) => void;
};

export type KendaliGantungan = {
  bersihkan: () => void;
  segarkanKeranjang: (items: ItemKeranjang[]) => void; // dipanggil React saat isi keranjang berubah
};

const TEKS = {
  sebentar: "Sebentar…",
  masuk: "Masuk keranjang",
  habis: "Stok habis",
  kosong: "Keranjangmu masih kosong.",
  ukuran: (u: string) => `Ukuran ${u}`,
  kurang: "Kurangi jumlah",
  tambahJumlah: "Tambah jumlah",
  hapus: (n: string) => `Hapus ${n}`,
};

type Sisi = "side" | "front" | "back";

export function pasangGantungan(section: HTMLElement, laci: HTMLElement, opsi: Opsi): KendaliGantungan {
  const bersih: (() => void)[] = [];
  function dengar(el: EventTarget, jenis: string, fn: (e: any) => void, o?: AddEventListenerOptions) {
    el.addEventListener(jenis, fn, o);
    bersih.push(() => el.removeEventListener(jenis, fn, o));
  }
  const $ = <T extends HTMLElement = HTMLElement>(nama: string) =>
    (section.querySelector(`[data-el="${nama}"]`) || laci.querySelector(`[data-el="${nama}"]`)) as T;

  // ---- Data ----
  const PRODUK = opsi.produk;
  const RAIL_ORDER = opsi.urutan;
  const modeTengah = opsi.mode === "tengah";
  const relLurus = opsi.rel === "lurus";
  const lengket = opsi.awal !== undefined; // sorotan menetap
  const N = RAIL_ORDER.length;
  const TAG_ANGLES = [-5, 4, -3, 6, -4, 3, -6, 4, -3, 5]; // kemiringan label harga
  // Data satu tampak baju; kalau tidak ada tampak belakang, pakai tampak depan
  const tampak = (sisi: Sisi, k: number): Tampak => {
    const t = PRODUK[k].tampak;
    return sisi === "side" ? t.samping : sisi === "front" ? t.depan : t.belakang || t.depan;
  };
  // Pasang gambar satu tampak ke elemen dengan skala `sk` (px per satuan rel)
  function lukis(el: HTMLElement, t: Tampak, sk: number, diKait: boolean) {
    el.style.width = t.kotak * sk + "px";
    el.style.height = (t.tinggi + 6) * sk + "px";
    el.style.left = (diKait ? -(t.kotak / 2) * sk : 0) + "px";
    el.style.top = "0px";
    el.style.backgroundImage = `url("${t.url}")`;
    el.style.backgroundSize = t.sw * sk + "px auto";
    el.style.backgroundPosition = `${-(t.kaitX - t.kotak / 2) * sk}px ${-t.atas * sk}px`;
  }

  // Gambar lembar dimuat dulu (dipakai animasi pembuka & tab Belakang)
  function preload(url: string) {
    return new Promise<void>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => (img.decode ? img.decode().then(() => resolve(), () => resolve()) : resolve());
      img.onerror = () => resolve();
      img.src = url;
    });
  }
  const urlAwal = new Set<string>();
  PRODUK.forEach((p) => { urlAwal.add(p.tampak.samping.url); urlAwal.add(p.tampak.depan.url); });
  const muatAwal = Promise.all([...urlAwal].map(preload));

  // ---- Elemen ----
  const pageEl = $("page");
  const stageEl = $("stage");
  const railZone = $("railZone");
  const railShadow = section.querySelector('[data-el="railShadow"]') as SVGPathElement;
  const railMain = section.querySelector('[data-el="railMain"]') as SVGPathElement;
  const railHigh = section.querySelector('[data-el="railHigh"]') as SVGPathElement;
  const garmentsEl = $("garments");
  const progressThumb = $("progressThumb");
  const hovNameEl = $("hovName");
  const hovPriceEl = $("hovPrice");
  const bagBtn = $("bagBtn");
  const bagCountEl = $("bagCount");
  const shopLink = $("shopLink");
  const searchPill = $("searchPill");
  const searchInput = $<HTMLInputElement>("searchInput");
  const qvEl = $("qv");
  const qvRod = $("qvRod");
  const qvImg = $("qvImg");
  const qvFront = $("qvFront");
  const qvBack = $("qvBack");
  const qvInfo = $("qvInfo");
  const qvCounter = $("qvCounter");
  const qvName = $("qvName");
  const qvPrice = $("qvPrice");
  const tabFront = $("tabFront");
  const tabBack = $("tabBack");
  const qvSizes = $("qvSizes");
  const qvAdd = $<HTMLButtonElement>("qvAdd");
  const qvAddText = $("qvAddText");
  const qvMetaName = $("qvMetaName");
  const qvMetaLink = $("qvMetaLink");
  const qvNote = $("qvNote");
  const qvClose = $("qvClose");
  const drawerChip = $("drawerChip");
  const drawerClose = $("drawerClose");
  const drawerList = $("drawerList");
  const drawerTotal = $("drawerTotal");
  const checkoutBtn = $("checkoutBtn");

  const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
  const touchOnlyMQ = matchMedia("(hover: none)");
  const isReduced = () => reducedMQ.matches;
  const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

  // ---- Ukuran tata letak (satuan u, seperti aslinya) ----
  let u = 1;
  let isMobile = false;
  let railTop = 240, railSag = 74, gap = 121, gs = 0.455, start = 113, zoneTop = 200;
  let pageW = section.clientWidth || 1440;
  let pageH = section.clientHeight || 836;
  let maxScroll = 0;

  // ---- Keadaan ----
  let target = 0; // posisi tujuan rel (px)
  let cur = 0; // posisi rel sekarang (mengejar target dengan halus)
  let vel = 0;
  let hoveredIdx = -1;
  let qvOpen = false;
  let qvIdx = -1;
  let qvView: "front" | "back" = "front";
  let qvSize = "S";
  let qvToken = 0;
  let qvAnim: Animation | null = null;
  let addingToCart = false;
  let cartOpen = false;
  let introDone = false;
  let terlihat = false;
  let rafId = 0;
  let items: ItemKeranjang[] = [];
  let barisBaru = ""; // baris keranjang yang baru masuk (diberi animasi)
  const timers: number[] = [];

  type Piece = { el: HTMLElement; drop: HTMLElement; sway: HTMLElement; lift: HTMLElement; faceSide: HTMLElement; faceFront: HTMLElement; hit: HTMLButtonElement; k: number };
  const pieceRefs: Piece[] = [];
  const swayStates: { a: number; av: number; offset: number }[] = [];

  // ---- Rel melengkung ----
  function railY(x: number) {
    const halfW = pageW * 0.5;
    const t = halfW > 0 ? (x - halfW) / halfW : 0;
    return (railTop + (relLurus ? 0 : railSag * (1 - t * t))) * u; // rel lurus: tanpa lengkungan
  }

  function drawRail() {
    const W = pageW;
    const zTop = zoneTop * u;
    const y0 = railY(0) - zTop;
    const yMid = railY(W * 0.5) - zTop;
    const yc = 2 * yMid - y0;
    railShadow.setAttribute("d", `M0 ${y0 + 4 * u} Q ${W * 0.5} ${yc + 4 * u} ${W} ${y0 + 4 * u}`);
    railShadow.setAttribute("stroke-width", String(3 * u));
    railMain.setAttribute("d", `M0 ${y0} Q ${W * 0.5} ${yc} ${W} ${y0}`);
    railMain.setAttribute("stroke-width", String(5.2 * u));
    railHigh.setAttribute("d", `M0 ${y0 - 1.3 * u} Q ${W * 0.5} ${yc - 1.3 * u} ${W} ${y0 - 1.3 * u}`);
    railHigh.setAttribute("stroke-width", String(1.1 * u));
  }

  function setVar(nama: string, nilai: string | number) {
    section.style.setProperty(nama, String(nilai));
  }

  function computeLayout() {
    const vw = section.clientWidth;
    const vh = section.clientHeight;
    if (!vw || !vh) return;
    isMobile = vw <= 820;
    // Desain acuan: 1440×836 (desktop) dan 390×716 (HP), sudah dikurangi tinggi navbar
    u = isMobile ? Math.min(vw / 390, vh / 716) : Math.min(vw / 1440, vh / 836);
    if (isMobile) {
      railTop = 232; railSag = 30; gap = 80; gs = 0.3; start = 46; zoneTop = 200;
      setVar("--eyebrow-top", 40); setVar("--headline-top", 62);
      setVar("--zone-bottom", 150); setVar("--foot-bottom", 150); setVar("--progress-bottom", 128);
    } else {
      railTop = 240; railSag = 74; gap = 121; gs = 0.455; start = 113; zoneTop = 200;
      setVar("--eyebrow-top", 64); setVar("--headline-top", 88);
      setVar("--zone-bottom", 120); setVar("--foot-bottom", 58); setVar("--progress-bottom", 64);
    }
    setVar("--u", u + "px");
    setVar("--gs", gs);
    setVar("--gap", gap);
    setVar("--zone-top", zoneTop);
    laci.style.setProperty("--u", u + "px");

    pageW = pageEl.clientWidth || vw;
    pageH = pageEl.clientHeight || vh;
    // Kalau semua barang muat di layar, susun di tengah dan rel tidak perlu digeser
    if ((2 * start + (N - 1) * gap) * u < vw) start = (vw / u - (N - 1) * gap) / 2;
    maxScroll = Math.max(0, (2 * start + (N - 1) * gap) * u - vw);
    target = clamp(target, 0, maxScroll);
    cur = clamp(cur, 0, maxScroll);

    drawRail();
    setVar("--rel-y", railY(0) - zoneTop * u + "px"); // posisi penjepit rel lurus
    if (qvOpen && qvIdx !== -1) positionQuickView(qvIdx);
  }

  // ---- Bangun 20 gantungan ----
  function buildGarments() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < N; i++) {
      const k = RAIL_ORDER[i];
      const ts = tampak("side", k);
      const tf = tampak("front", k);
      const p = PRODUK[k];

      const g = document.createElement("div");
      g.className = "g";
      g.dataset.idx = String(i);
      // Ukuran dalam satuan rel; CSS mengalikannya dengan --gs dan --u
      g.style.setProperty("--side-h", String(ts.tinggi + 6));
      g.style.setProperty("--side-k", String(ts.kotak));
      g.style.setProperty("--side-sw", String(ts.sw));
      g.style.setProperty("--side-bx", String(-(ts.kaitX - ts.kotak / 2)));
      g.style.setProperty("--side-by", String(-ts.atas));
      g.style.setProperty("--front-h", String(tf.tinggi + 6));
      g.style.setProperty("--front-k", String(tf.kotak));
      g.style.setProperty("--front-sw", String(tf.sw));
      g.style.setProperty("--front-bx", String(-(tf.kaitX - tf.kotak / 2)));
      g.style.setProperty("--front-by", String(-tf.atas));

      const drop = document.createElement("div");
      drop.className = "drop";
      const sway = document.createElement("div");
      sway.className = "sway";
      const lift = document.createElement("div");
      lift.className = "lift";

      const faceSide = document.createElement("div");
      faceSide.className = "face side";
      faceSide.style.backgroundImage = `url("${ts.url}")`;
      const faceFront = document.createElement("div");
      faceFront.className = "face front";
      faceFront.style.backgroundImage = `url("${tf.url}")`;

      const tag = document.createElement("div");
      tag.className = "tag";
      tag.textContent = hargaRingkas(p.harga);
      tag.style.transform = `rotate(${TAG_ANGLES[i % 10]}deg)`;

      lift.append(faceSide, faceFront, tag);
      sway.appendChild(lift);
      drop.appendChild(sway);

      const shadow = document.createElement("div");
      shadow.className = "shadow";

      const hit = document.createElement("button");
      hit.type = "button";
      hit.className = "hit";
      hit.setAttribute("aria-label", `${p.nama}, ${formatRupiah(p.harga)}`);

      g.append(drop, shadow, hit);
      frag.appendChild(g);
      pieceRefs.push({ el: g, drop, sway, lift, faceSide, faceFront, hit, k });
      swayStates.push({ a: 0, av: 0, offset: 0 });
    }
    garmentsEl.appendChild(frag);
  }

  function setHover(idx: number) {
    if (hoveredIdx === idx) return;
    if (idx === -1 && lengket) return; // sorotan menetap pada barang terpilih
    if (hoveredIdx !== -1 && pieceRefs[hoveredIdx]) pieceRefs[hoveredIdx].el.classList.remove("hov");
    hoveredIdx = idx;
    if (idx !== -1 && pieceRefs[idx]) {
      const p = PRODUK[pieceRefs[idx].k];
      pieceRefs[idx].el.classList.add("hov");
      hovNameEl.textContent = p.nama;
      hovPriceEl.textContent = formatRupiah(p.harga);
      stageEl.classList.add("has-hov");
    } else {
      stageEl.classList.remove("has-hov");
    }
  }

  function setTengah(idx: number) {
    hoveredIdx = idx;
    const p = PRODUK[pieceRefs[idx].k];
    hovNameEl.textContent = p.nama;
    hovPriceEl.textContent = formatRupiah(p.harga);
    stageEl.classList.add("has-hov");
  }

  // ---- Quick-view ----
  function paintCropFace(el: HTMLElement, view: Sisi, k: number, scale: number, centeredOnHook: boolean) {
    lukis(el, tampak(view, k), scale, centeredOnHook);
  }

  function getQuickViewMetrics(idx: number) {
    const k = RAIL_ORDER[idx];
    if (isMobile) {
      const infoHeight = qvInfo.offsetHeight || 310 * u;
      const maxImgH = Math.max(120 * u, pageH - 24 * u - infoHeight - 64 * u - 14 * u);
      const tallerH = Math.max(tampak("front", k).tinggi + 6, tampak("back", k).tinggi + 6);
      return { hookX: pageW * 0.5, hookY: 64 * u, scale: Math.min(0.46 * u, maxImgH / tallerH) };
    }
    // Desktop: tinggi baju dibatasi supaya muat di section (aslinya 0.9u)
    const tallerH = Math.max(tampak("front", k).tinggi + 6, tampak("back", k).tinggi + 6);
    return { hookX: 440 * u, hookY: 62 * u, scale: Math.min(0.9 * u, (pageH - 90 * u) / tallerH) };
  }

  function positionQuickView(idx: number) {
    const k = RAIL_ORDER[idx];
    const m = getQuickViewMetrics(idx);
    qvRod.style.left = m.hookX + "px";
    qvRod.style.height = m.hookY + "px";
    qvImg.style.left = m.hookX + "px";
    qvImg.style.top = m.hookY + "px";
    paintCropFace(qvFront, "front", k, m.scale, true);
    paintCropFace(qvBack, "back", k, m.scale, true);
    return m;
  }

  function setQuickViewTab(view: "front" | "back") {
    if (view === "back") {
      qvView = "back";
      tabFront.classList.remove("is-active");
      tabBack.classList.add("is-active");
      const token = qvToken;
      preload(tampak("back", RAIL_ORDER[qvIdx]).url).then(() => {
        if (qvOpen && qvView === "back" && token === qvToken) qvImg.classList.add("show-back");
      });
    } else {
      qvView = "front";
      tabBack.classList.remove("is-active");
      tabFront.classList.add("is-active");
      qvImg.classList.remove("show-back");
    }
  }

  function setSelectedSize(size: string) {
    qvSize = size;
    qvSizes.querySelectorAll<HTMLElement>(".qv-size").forEach((b) => {
      b.classList.toggle("is-sel", b.dataset.size === size);
      b.setAttribute("aria-pressed", b.dataset.size === size ? "true" : "false");
    });
  }

  // Kunci scroll halaman saat quick-view / laci terbuka (supaya rel tidak ikut bergerak)
  function kunciScroll() {
    document.documentElement.style.overflow = qvOpen || cartOpen ? "hidden" : "";
  }

  // Setelah animasi terbang selesai, browser kadang tidak menggambar ulang foto di quick-view (area kosong
  // padahal gayanya benar). Mengubah gaya lapisan itu memaksa gambar ulang.
  function segarkanLapisanQv() {
    qvImg.style.zIndex = "2";
    requestAnimationFrame(() => { qvImg.style.zIndex = "3"; });
  }

  function openQuickView(idx: number) {
    if (addingToCart) return;
    if (cartOpen) setCartOpen(false);
    const token = ++qvToken;
    if (qvAnim) { qvAnim.cancel(); qvAnim = null; }
    if (qvIdx !== -1 && qvIdx !== idx && pieceRefs[qvIdx]) pieceRefs[qvIdx].el.classList.remove("qv-hidden");

    qvIdx = idx;
    const p = PRODUK[RAIL_ORDER[idx]];
    qvCounter.textContent = `${idx + 1} / ${N}`;
    qvName.textContent = p.nama;
    qvPrice.textContent = formatRupiah(p.harga);
    qvMetaName.textContent = p.nama;
    qvNote.textContent = p.deskripsi;
    qvNote.classList.remove("is-open");

    // Ukuran yang stoknya habis dicoret & tidak bisa dipilih; ukuran pertama yang tersedia langsung terpilih
    let pertama = "";
    qvSizes.querySelectorAll<HTMLButtonElement>(".qv-size").forEach((b) => {
      const habis = stokUkuran(p.id, b.dataset.size!) === 0;
      b.disabled = habis;
      b.classList.toggle("is-habis", habis);
      b.title = habis ? TEKS.habis : "";
      if (!habis && !pertama) pertama = b.dataset.size!;
    });
    setSelectedSize(pertama);
    // Semua ukuran habis: tombol berubah jadi "Stok habis"
    qvAdd.disabled = !pertama;
    qvAdd.classList.toggle("is-habis", !pertama);
    qvAddText.textContent = pertama ? TEKS.masuk : TEKS.habis;
    setQuickViewTab("front");
    tabBack.hidden = !PRODUK[RAIL_ORDER[idx]].tampak.belakang;
    qvImg.classList.remove("show-back");
    qvImg.style.opacity = "";
    qvImg.style.transform = "";
    qvImg.style.zIndex = "";

    // FLIP: catat posisi baju kecil di rel, lalu terbangkan ke posisi besar
    const ref = pieceRefs[idx];
    const menghadap = modeTengah ? (ref.el.dataset.hadap || "0") === "1" : ref.el.classList.contains("hov");
    const srcFace = menghadap ? ref.faceFront : ref.faceSide;
    const srcRect = srcFace.getBoundingClientRect();
    const m = positionQuickView(idx);
    const dstRect = qvFront.getBoundingClientRect();

    ref.el.classList.add("qv-hidden");
    qvEl.classList.remove("is-animating");
    section.classList.add("qv-open");
    kunciScroll();

    if (isReduced() || !dstRect.height || !srcRect.height) return;

    const pr = pageEl.getBoundingClientRect();
    const scale = srcRect.height / dstRect.height;
    const dx = srcRect.left + srcRect.width * 0.5 - pr.left - m.hookX;
    const dy = srcRect.top - pr.top - m.hookY;

    qvEl.classList.add("is-animating");
    qvAnim = qvImg.animate(
      [
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`, opacity: 0.6 },
        { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
      ],
      { duration: 700, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }
    );
    qvAnim.onfinish = () => {
      if (token !== qvToken || !qvAnim) return;
      qvAnim.cancel();
      qvImg.style.transform = "";
      qvImg.style.opacity = "";
      qvEl.classList.remove("is-animating");
      qvAnim = null;
      segarkanLapisanQv();
    };
  }

  function closeQuickView(skipFlight: boolean) {
    if (!qvOpen && !section.classList.contains("qv-open")) return;
    const token = ++qvToken;
    if (qvAnim) { qvAnim.cancel(); qvAnim = null; }

    const idx = qvIdx;
    const ref = idx !== -1 ? pieceRefs[idx] : null;
    section.classList.remove("qv-open");
    qvOpen = false;
    kunciScroll();
    if (!modeTengah) setHover(-1);

    if (skipFlight || isReduced() || !ref) {
      if (ref) ref.el.classList.remove("qv-hidden");
      qvEl.classList.remove("is-animating");
      qvImg.style.transform = "";
      qvImg.style.opacity = "";
      qvIdx = -1;
      return;
    }

    // Terbang balik ke posisi di rel
    const m = getQuickViewMetrics(idx);
    const activeFace = qvView === "back" ? qvBack : qvFront;
    const dstRect = activeFace.getBoundingClientRect();
    const srcRect = ref.faceSide.getBoundingClientRect();
    const pr = pageEl.getBoundingClientRect();
    const scale = dstRect.height > 0 ? srcRect.height / dstRect.height : 0.5;
    const dx = srcRect.left + srcRect.width * 0.5 - pr.left - m.hookX;
    const dy = srcRect.top - pr.top - m.hookY;

    qvEl.classList.add("is-animating");
    const anim = qvImg.animate(
      [
        { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`, opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(.55,0,.2,1)", fill: "forwards" }
    );
    qvAnim = anim;
    anim.onfinish = () => {
      if (token !== qvToken) return;
      anim.cancel();
      qvImg.style.transform = "";
      qvImg.style.opacity = "";
      qvEl.classList.remove("is-animating");
      ref.el.classList.remove("qv-hidden");
      qvIdx = -1;
      qvAnim = null;
    };
  }

  // ---- Masuk keranjang + baju terbang ke ikon tas ----
  function addToCartFlow() {
    if (!qvOpen || qvIdx === -1 || addingToCart) return;
    const idx = qvIdx;
    const k = RAIL_ORDER[idx];
    const size = qvSize;
    if (!size) return;
    // Stok ukuran ini sudah habis/terpakai semua di keranjang: tanpa animasi terbang,
    // biarkan keranjang yang menampilkan pemberitahuan stok
    if (opsi.sisaStok(PRODUK[k].id, size) <= 0) {
      commitCartAdd(k, size);
      return;
    }

    if (isReduced()) {
      commitCartAdd(k, size);
      closeQuickView(true);
      return;
    }

    addingToCart = true;
    qvAdd.classList.add("is-adding");
    qvAddText.textContent = TEKS.sebentar;

    timers.push(window.setTimeout(() => {
      const activeFace = qvView === "back" ? qvBack : qvFront;
      const faceRect = activeFace.getBoundingClientRect();
      const m = getQuickViewMetrics(idx);
      const tv = tampak(qvView, k);

      const clone = document.createElement("div");
      clone.className = "gantungan-fly";
      clone.style.left = faceRect.left + "px";
      clone.style.top = faceRect.top + "px";
      clone.style.width = faceRect.width + "px";
      clone.style.height = faceRect.height + "px";
      clone.style.backgroundImage = `url("${tv.url}")`;
      clone.style.backgroundSize = tv.sw * m.scale + "px auto";
      clone.style.backgroundPosition = `${-(tv.kaitX - tv.kotak / 2) * m.scale}px ${-tv.atas * m.scale}px`;
      document.body.appendChild(clone);

      const ref = pieceRefs[idx];
      closeQuickView(true);

      // Baju "digantung lagi" di rel: jatuh pelan lalu berayun
      ref.drop.animate(
        [{ transform: `translateY(${-24 * u}px)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }],
        { duration: 520, delay: 260, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" }
      );
      timers.push(window.setTimeout(() => { if (swayStates[idx]) swayStates[idx].av += 1.4; }, 260));

      const bagRect = bagBtn.getBoundingClientRect();
      const dx = bagRect.left + bagRect.width * 0.5 - (faceRect.left + faceRect.width * 0.5);
      const dy = bagRect.top + bagRect.height * 0.5 - (faceRect.top + faceRect.height * 0.42);
      const endScale = Math.max(0.04, (bagRect.height * 1.6) / Math.max(1, faceRect.height));

      const fly = clone.animate(
        [
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          { offset: 0.45, transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - 90 * u}px, 0) scale(${(1 + endScale) * 0.42})`, opacity: 1 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${endScale})`, opacity: 0.35 },
        ],
        { duration: 820, easing: "cubic-bezier(.55,.05,.35,1)", fill: "forwards" }
      );
      fly.onfinish = () => {
        clone.remove();
        qvAdd.classList.remove("is-adding");
        qvAddText.textContent = TEKS.masuk;
        addingToCart = false;
        commitCartAdd(k, size);
        bagCountEl.animate(
          [{ transform: "scale(1)" }, { offset: 0.45, transform: "scale(1.45)" }, { transform: "scale(1)" }],
          { duration: 500, easing: "cubic-bezier(.3,1.6,.5,1)" }
        );
        bagBtn.animate(
          [
            { transform: "scale(1) rotate(0deg)" },
            { offset: 0.35, transform: "scale(1.22) rotate(-6deg)" },
            { offset: 0.7, transform: "scale(0.94) rotate(0deg)" },
            { transform: "scale(1) rotate(0deg)" },
          ],
          { duration: 520, easing: "ease-out" }
        );
      };
    }, 1000));
  }

  function commitCartAdd(k: number, size: string) {
    const p = PRODUK[k];
    barisBaru = `${p.id}|${size}`;
    opsi.tambah({ id: p.id, nama: p.nama, harga: p.harga, gambar: p.gambar, ukuran: size });
  }

  // ---- Laci keranjang ----
  function updateCartCounts() {
    const qty = items.reduce((s, i) => s + i.jumlah, 0);
    const total = items.reduce((s, i) => s + i.jumlah * i.harga, 0);
    bagCountEl.textContent = String(qty);
    drawerChip.textContent = String(qty);
    drawerTotal.textContent = formatRupiah(total);
  }

  function renderCart() {
    drawerList.innerHTML = "";
    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "drawer-empty";
      empty.textContent = TEKS.kosong;
      drawerList.appendChild(empty);
      updateCartCounts();
      return;
    }
    const frag = document.createDocumentFragment();
    for (const item of items) {
      const kunci = `${item.id}|${item.ukuran}`;
      const row = document.createElement("div");
      row.className = "cart-row" + (kunci === barisBaru ? " is-new" : "");

      const thumb = document.createElement("div");
      thumb.className = "cart-thumb";
      const img = document.createElement("img");
      img.src = item.gambar;
      img.alt = "";
      thumb.appendChild(img);

      const mid = document.createElement("div");
      const nameEl = document.createElement("div");
      nameEl.className = "cart-info-name";
      nameEl.textContent = item.nama;
      const metaEl = document.createElement("div");
      metaEl.className = "cart-info-meta";
      metaEl.innerHTML = `${TEKS.ukuran(item.ukuran)}<br>${formatRupiah(item.harga)}`;

      const ctrls = document.createElement("div");
      ctrls.className = "cart-controls";
      const stepper = document.createElement("div");
      stepper.className = "stepper";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.setAttribute("aria-label", TEKS.kurang);
      minus.textContent = "−";
      minus.addEventListener("click", () => opsi.ubahJumlah(item.id, item.ukuran, -1));
      const qtyVal = document.createElement("span");
      qtyVal.textContent = String(item.jumlah);
      const plus = document.createElement("button");
      plus.type = "button";
      plus.setAttribute("aria-label", TEKS.tambahJumlah);
      plus.textContent = "+";
      plus.addEventListener("click", () => opsi.ubahJumlah(item.id, item.ukuran, 1));
      stepper.append(minus, qtyVal, plus);

      const trash = document.createElement("button");
      trash.type = "button";
      trash.className = "trash-btn";
      trash.setAttribute("aria-label", TEKS.hapus(item.nama));
      trash.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 4h11M5.5 4V2.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V4M6.5 7v4.5M9.5 7v4.5M4 4l.7 9a1.5 1.5 0 0 0 1.5 1.4h3.6a1.5 1.5 0 0 0 1.5-1.4L12 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      trash.addEventListener("click", () => opsi.hapus(item.id, item.ukuran));

      ctrls.append(stepper, trash);
      mid.append(nameEl, metaEl, ctrls);

      const lineTotal = document.createElement("div");
      lineTotal.className = "cart-line-total";
      lineTotal.textContent = formatRupiah(item.jumlah * item.harga);

      row.append(thumb, mid, lineTotal);
      frag.appendChild(row);
    }
    barisBaru = "";
    drawerList.appendChild(frag);
    updateCartCounts();
  }

  function setCartOpen(open: boolean) {
    cartOpen = open;
    section.classList.toggle("cart-open", open);
    laci.classList.toggle("is-open", open);
    laci.setAttribute("aria-hidden", open ? "false" : "true");
    kunciScroll();
    if (open) renderCart();
  }

  // ---- GSAP ScrollTrigger: pin section, scroll halaman menggerakkan rel ----
  const tinggiNavbar = () =>
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tinggi-navbar")) || 64;
  ScrollTrigger.addEventListener("refreshInit", computeLayout);
  bersih.push(() => ScrollTrigger.removeEventListener("refreshInit", computeLayout));

  let sinkronDariScroll = true;
  const st = ScrollTrigger.create({
    trigger: section,
    start: () => `top ${tinggiNavbar()}px`,
    end: () => `+=${maxScroll}`,
    pin: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      if (sinkronDariScroll) target = clamp(self.scroll() - self.start, 0, maxScroll);
    },
  });

  // Ubah posisi rel dari tombol/seret/pencarian: halaman ikut di-scroll ke posisi yang sama
  function aturTarget(nilai: number) {
    if (maxScroll <= 0) return; // rel tidak bisa digeser (semua barang sudah terlihat)
    target = clamp(nilai, 0, maxScroll);
    sinkronDariScroll = false;
    window.scrollTo({ top: st.start + target, behavior: "instant" as ScrollBehavior });
    requestAnimationFrame(() => { sinkronDariScroll = true; });
  }

  // ---- Seret / lempar rel ----
  let pointerDown = false;
  let dragging = false;
  let justDragged = false;
  let dragStartX = 0;
  let dragStartTarget = 0;
  let dragSamples: { x: number; t: number }[] = [];
  let activePointerId: number | null = null;

  dengar(railZone, "pointerdown", (e: PointerEvent) => {
    if (qvOpen || e.button > 0) return;
    pointerDown = true;
    dragging = false;
    justDragged = false;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartTarget = target;
    dragSamples = [{ x: e.clientX, t: performance.now() }];
  });

  dengar(window, "pointermove", (e: PointerEvent) => {
    if (!pointerDown || e.pointerId !== activePointerId) return;
    const dx = e.clientX - dragStartX;
    if (!dragging && Math.abs(dx) > 6) {
      dragging = true;
      railZone.classList.add("dragging");
      setHover(-1);
    }
    if (dragging) {
      aturTarget(dragStartTarget - dx * 1.15);
      const now = performance.now();
      dragSamples.push({ x: e.clientX, t: now });
      while (dragSamples.length > 2 && now - dragSamples[0].t > 90) dragSamples.shift();
    }
  });

  function endDrag(e?: PointerEvent) {
    if (!pointerDown || (e && e.pointerId !== activePointerId)) return;
    pointerDown = false;
    if (dragging) {
      dragging = false;
      justDragged = true;
      railZone.classList.remove("dragging");
      const now = performance.now();
      const recent = dragSamples[0];
      const last = dragSamples[dragSamples.length - 1];
      if (recent && last && now - recent.t < 140 && last.t > recent.t) {
        const releaseVelocity = (last.x - recent.x) / (last.t - recent.t);
        aturTarget(target - releaseVelocity * 260); // lemparan
      }
      timers.push(window.setTimeout(() => { justDragged = false; }, 60));
    }
    activePointerId = null;
  }
  dengar(window, "pointerup", endDrag);
  dengar(window, "pointercancel", endDrag);

  dengar(railZone, "click", (e: MouseEvent) => {
    if (justDragged) return;
    if (!modeTengah && !(e.target as HTMLElement).closest(".hit")) setHover(-1);
  });

  // Geser horizontal trackpad di atas rel (scroll vertikal dibiarkan ke halaman)
  dengar(railZone, "wheel", (e: WheelEvent) => {
    if (qvOpen || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    aturTarget(target + e.deltaX * 0.9);
  }, { passive: false });

  dengar(window, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (qvOpen) closeQuickView(false);
      else if (cartOpen) setCartOpen(false);
      return;
    }
    // Panah kiri/kanan hanya saat section ini sedang di layar (di-pin)
    if (qvOpen || cartOpen || !st.isActive || document.activeElement === searchInput) return;
    if (e.key === "ArrowRight") aturTarget(target + gap * u);
    else if (e.key === "ArrowLeft") aturTarget(target - gap * u);
  });

  function attachGarmentEvents() {
    pieceRefs.forEach((ref, idx) => {
      dengar(ref.hit, "pointerenter", (e: PointerEvent) => {
        if (modeTengah || e.pointerType !== "mouse" || dragging || addingToCart || qvOpen) return;
        setHover(idx);
      });
      dengar(ref.hit, "pointerleave", (e: PointerEvent) => {
        if (modeTengah || e.pointerType !== "mouse") return;
        if (hoveredIdx === idx) setHover(-1);
      });
      dengar(ref.hit, "click", (e: MouseEvent) => {
        e.stopPropagation();
        if (justDragged || addingToCart) return;
        // Layar sentuh: ketuk pertama = sorot, ketuk kedua = buka
        if (!modeTengah && touchOnlyMQ.matches && hoveredIdx !== idx) {
          setHover(idx);
          return;
        }
        qvOpen = true;
        openQuickView(idx);
      });
    });
  }

  // ---- Kontrol quick-view ----
  dengar(tabFront, "click", () => setQuickViewTab("front"));
  dengar(tabBack, "click", () => setQuickViewTab("back"));
  dengar(qvSizes, "click", (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>(".qv-size");
    if (btn && btn.dataset.size) setSelectedSize(btn.dataset.size);
  });
  dengar(qvAdd, "click", addToCartFlow);
  dengar(qvClose, "click", () => closeQuickView(false));
  dengar(qvMetaLink, "click", () => {
    const buka = !qvNote.classList.contains("is-open");
    qvNote.classList.toggle("is-open", buka);
    qvMetaLink.setAttribute("aria-expanded", buka ? "true" : "false");
  });

  // ---- Tas, laci, checkout ----
  dengar(bagBtn, "click", () => setCartOpen(!cartOpen));
  dengar(drawerClose, "click", () => setCartOpen(false));
  dengar(checkoutBtn, "click", () => {
    if (items.length === 0) return;
    setCartOpen(false); // tutup laci & buka kunci scroll dulu
    opsi.keCheckout();
  });

  // "Lihat semua koleksi": geser rel 3 baju, kembali ke awal kalau sudah di ujung
  dengar(shopLink, "click", () => {
    if (opsi.tautan === "buka") {
      // Buka quick-view barang yang sedang terpilih
      if (hoveredIdx !== -1) { qvOpen = true; openQuickView(hoveredIdx); }
      return;
    }
    const step = gap * u * 3;
    aturTarget(cur + step >= maxScroll - 10 ? 0 : cur + step);
  });

  // ---- Pencarian ----
  dengar(searchPill, "click", () => {
    if (cartOpen) return;
    searchPill.classList.add("is-editing");
    searchInput.focus();
  });
  dengar(searchInput, "blur", () => {
    if (!searchInput.value.trim()) searchPill.classList.remove("is-editing");
  });
  // Aturan cocok sama dengan kotak cari di Navbar (src/data/cari.ts)
  dengar(searchInput, "input", () => {
    const q = searchInput.value;
    if (!normalisasi(q)) return;
    for (let i = 0; i < N; i++) {
      if (cocok(PRODUK[RAIL_ORDER[i]], q)) {
        aturTarget((start + i * gap) * u - pageW * 0.5);
        setHover(i);
        break;
      }
    }
  });
  dengar(searchInput, "keydown", (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      searchInput.value = "";
      searchInput.blur();
      searchPill.classList.remove("is-editing");
      setHover(-1);
    }
  });

  // ---- Animasi pembuka (saat section pertama kali terlihat) ----
  function runIntro() {
    if (introDone) return;
    introDone = true;
    section.classList.remove("is-loading");
    if (isReduced()) return;


    pieceRefs.forEach((ref, idx) => {
      ref.drop.animate(
        [
          { transform: `translateY(${-42 * u}px)`, opacity: 0, filter: "blur(6px)" },
          { transform: "translateY(0)", opacity: 1, filter: "blur(0px)" },
        ],
        { duration: 620, delay: idx * 70, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" }
      );
      timers.push(window.setTimeout(() => { swayStates[idx].av += idx % 2 === 0 ? 1.6 : -1.6; }, idx * 70 + 420));
    });

    section.querySelectorAll<HTMLElement>(".headline > span").forEach((w, j) => {
      w.animate(
        [
          { filter: "blur(12px)", opacity: 0, transform: `translateY(${6 * u}px)` },
          { filter: "blur(0px)", opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 820, delay: 60 + j * 110, easing: "cubic-bezier(.25,.8,.3,1)", fill: "backwards" }
      );
    });
    const muncul = (sel: string, delay: number) =>
      section.querySelector(sel)!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: "ease-out", fill: "backwards" });
    muncul(".foot-left", 600);
    muncul(".progress", 680);
    muncul(".foot-right", 760);
  }

  // ---- Satu loop rAF: posisi rel, ayunan, tetangga menyingkir, progress ----
  let lastTs = performance.now();
  const NEIGHBOR_MAG = [0, 50, 24, 9, 0];

  function tick(ts: number) {
    rafId = 0;
    const dt = Math.min(3, Math.max(0.1, (ts - lastTs) / 16.667));
    lastTs = ts;

    const currentW = pageEl.clientWidth;
    if (currentW && currentW !== pageW) {
      pageW = currentW; // berubah saat laci keranjang membuat halaman bergeser
      drawRail();
    }

    const prevCur = cur;
    cur += (target - cur) * (1 - Math.pow(1 - 0.085, dt));
    vel = (cur - prevCur) / dt;

    const zTop = zoneTop * u;
    const reduced = isReduced();
    const offsetEase = 1 - Math.pow(1 - 0.16, dt);
    const gsRatio = (gs / 0.48) * u;

    // Mode tengah: baju yang paling dekat ke tengah layar = baju "aktif"
    let kuatTengah = 1;
    if (modeTengah && !qvOpen) {
      const tengah = pageW / 2;
      let terdekat = 0, jarakMin = Infinity;
      for (let i = 0; i < pieceRefs.length; i++) {
        const jarak = Math.abs((start + i * gap) * u - cur - tengah);
        if (jarak < jarakMin) { jarakMin = jarak; terdekat = i; }
      }
      kuatTengah = clamp(1 - jarakMin / (gap * u * 0.9), 0, 1);
      if (terdekat !== hoveredIdx) setTengah(terdekat);
    }

    for (let i = 0; i < pieceRefs.length; i++) {
      const st2 = swayStates[i];
      let targetOffset = 0;
      if (hoveredIdx !== -1 && hoveredIdx !== i) {
        const d = i - hoveredIdx;
        targetOffset = (d > 0 ? 1 : -1) * NEIGHBOR_MAG[Math.min(Math.abs(d), 4)] * gsRatio * kuatTengah;
      }
      st2.offset += (targetOffset - st2.offset) * offsetEase;

      const x = (start + i * gap) * u - cur + st2.offset;
      const y = railY(x) - 3 * u - zTop;
      pieceRefs[i].el.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      if (modeTengah) {
        // Makin dekat ke tengah, makin berputar menghadap depan dan makin besar
        const t = clamp(1 - Math.abs(x - pageW / 2) / (gap * u * 0.9), 0, 1);
        const ref = pieceRefs[i];
        ref.faceSide.style.transform = `rotateY(${(-90 * t).toFixed(2)}deg)`;
        ref.faceFront.style.transform = `rotateY(${(90 * (1 - t)).toFixed(2)}deg)`;
        ref.lift.style.transform = `translateY(${(12 * u * t).toFixed(2)}px) scale(${(1 + 0.22 * t).toFixed(4)})`;
        ref.el.style.zIndex = String(1 + Math.round(t * 10));
        ref.el.dataset.hadap = t > 0.5 ? "1" : "0";
      }

      if (reduced) {
        if (st2.a !== 0) {
          st2.a = 0;
          st2.av = 0;
          pieceRefs[i].sway.style.transform = "rotate(0deg)";
        }
      } else {
        // Ayunan pegas: makin cepat rel bergerak, makin miring bajunya
        const targetAngle = clamp(-vel * 0.22, -7, 7);
        st2.av += (targetAngle - st2.a) * 0.05 * dt;
        st2.av *= Math.pow(0.88, dt);
        st2.a += st2.av * dt;
        pieceRefs[i].sway.style.transform = `rotate(${st2.a.toFixed(3)}deg)`;
      }
    }

    const prog = maxScroll > 0 ? cur / maxScroll : 0;
    progressThumb.style.left = clamp(prog, 0, 1) * 42 + "%";

    if (terlihat) rafId = requestAnimationFrame(tick);
  }

  // Loop hanya jalan saat section terlihat (hemat baterai)
  const io = new IntersectionObserver((entri) => {
    terlihat = entri[entri.length - 1].isIntersecting;
    if (terlihat && !rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
    if (terlihat && !introDone) {
      Promise.race([
        Promise.all([document.fonts.ready, muatAwal]),
        new Promise((r) => timers.push(window.setTimeout(r, 2500))),
      ]).then(runIntro);
    }
  }, { threshold: 0.2 });
  io.observe(section);

  // ---- Mulai ----
  computeLayout();
  buildGarments();
  if (lengket) setHover(clamp(opsi.awal!, 0, N - 1));
  attachGarmentEvents();
  ScrollTrigger.refresh();

  return {
    segarkanKeranjang(baru) {
      items = baru;
      updateCartCounts();
      if (cartOpen) renderCart();
    },
    bersihkan() {
      bersih.forEach((f) => f());
      io.disconnect();
      st.kill();
      cancelAnimationFrame(rafId);
      timers.forEach((t) => clearTimeout(t));
      if (qvAnim) qvAnim.cancel();
      document.documentElement.style.overflow = "";
      document.querySelectorAll(".gantungan-fly").forEach((el) => el.remove());
      garmentsEl.innerHTML = "";
      drawerList.innerHTML = "";
      section.classList.remove("qv-open", "cart-open");
      section.classList.add("is-loading");
      laci.classList.remove("is-open");
    },
  };
}
