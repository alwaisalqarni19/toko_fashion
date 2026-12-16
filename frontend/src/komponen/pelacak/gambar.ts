/*
  Gambar isometrik "Pelacak Pesanan": konveyor sabuk di atas pelat lantai, dengan 3 stasiun.
    Diproses  : meja kemas + lengan pengemas dengan gulungan selotip (sisi belakang)
    Dikirim   : gerbang pemindai dengan garis laser dan tanda panah
    Selesai   : rak rol penerima dengan papan centang di ujung
  Semua path statis dihitung SEKALI saat modul dimuat. Paket dibangun di x = 0 lalu digeser.
  Satuan dunia ≈ 1 px benda asli: x = sepanjang sabuk, y = ke dalam (+y = sisi depan), z = ke atas.

  Urutan gambar (belakang → depan):
    lantai → rangka bawah & benda sisi belakang (urut kedalaman) → kanal belakang → rol rak, sabuk, laser
    → PAKET → lengan pengemas → kanal depan, rak depan, papan centang → gerbang depan → motor & panel.
*/
import {
  corners,
  cylinder,
  depthOf,
  dotsSvg,
  faceTextSvg,
  fitProjection,
  haloOf,
  insetPlan,
  iso,
  lineOnTop,
  lineSvg,
  pathOf,
  planOutline,
  ring,
  sideArc,
  sideMatrix,
  sideSeam,
  slabOf,
  solidSvg,
  topTicks,
  boxCorners,
  type Flat,
  type Plan,
  type Point3,
  type Projection,
  type Tone,
} from "./iso-kit";
import { kotakBulat, lingkaran, prismaRebah, type Titik2 } from "./prisma";

// ---------- Kamera & kanvas ----------
export const LEBAR = 640;
export const TINGGI = 360;
const AZIMUT = 58; // sisi panjang konveyor (dan sisi paket bertiket) menghadap penonton

// ---------- Ukuran dunia ----------
const LANTAI: Plan = { x: -205, y: -66, w: 457, d: 132, r: 8 };
const SABUK_Z = 44; // permukaan atas sabuk
const ROL_R = 6;
const ROL_X = 150; // rol ujung di x = ±150
const RAIL_X = 158; // kanal rangka sampai x = ±158
export const PAKET = { panjang: 52, lebar: 32, tinggi: 30 };

// Posisi paket (pusat, sumbu x) untuk tiap titik.
// Dikirim: paket berhenti tepat setelah gerbang (x 15) supaya tiang depan tidak menutupi stikernya;
// laser masih mengenai ujung depan paket.
export const POSISI = { awal: -118, Diproses: -70, Dikirim: 37, Selesai: 200 } as const;
const GERBANG_X = 15;
export const UJUNG_SABUK = ROL_X + ROL_R; // lewat dari sini paket sudah di rak

const TITIK_BATAS: Point3[] = [
  ...boxCorners(LANTAI, -12, 0),
  [-70, -54, 109],
  [15, -38, 99],
  [15, 38, 99],
  [-150, 66, 47],
  [240, -25, 68],
  [240, 25, 68],
];
export const P: Projection = fitProjection(TITIK_BATAS, LEBAR, TINGGI, { pad: 18, azimuth: AZIMUT });

// ---------- Pembantu ----------
type Opsi = { tone?: Tone; crease?: Tone | "none"; inner?: string; className?: string; lit?: boolean };
const S = (paths: Parameters<typeof solidSvg>[0], o: Opsi = {}) => solidSvg(paths, { tone: "mid", ...o });
const garis = (titik: Point3[], tutup = false) => pathOf(titik.map((t) => iso(t, P)), tutup);
const titik = (daftar: Point3[]): Flat[] => daftar.map((t) => iso(t, P));
const persegi = (a: number, z: number, h: number): Titik2[] => [[a - h, z - h], [a + h, z - h], [a + h, z + h], [a - h, z + h]];
const rect = (a0: number, z0: number, a1: number, z1: number): Titik2[] => [[a0, z0], [a1, z0], [a1, z1], [a0, z1]];
const kedalaman = (t: Point3) => depthOf(t, P);

// Tiang persegi (tabung baja) berdiri tegak
const tiang = (x: number, y: number, h: number, z0: number, z1: number) =>
  slabOf({ x: x - h, y: y - h, w: h * 2, d: h * 2, r: Math.min(1, h * 0.3) }, z0, z1 - z0, P, 3, 0.4);

// Kaki penyetel: piringan karet + ulir
function kakiPenyetel(x: number, y: number) {
  return S(cylinder(x, y, 4.6, 0, 1.6, P, 28), { tone: "lo" }) + S(cylinder(x, y, 1.6, 1.6, 2.4, P, 14), { tone: "mid", crease: "lo" });
}

// Sudut (di bidang x–z) yang paling menghadap penonton, untuk silinder rebah sepanjang y
const RAD = Math.PI / 180;
const HADAP_Y = Math.atan2(Math.sin(30 * RAD), Math.cos(AZIMUT * RAD) * Math.cos(30 * RAD));

// Busur separuh-depan pada silinder rebah sepanjang y (sambungan badan motor), ujungnya di siluet
function busurY(cx: number, cz: number, r: number, y: number) {
  const t: Point3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = HADAP_Y - Math.PI / 2 + (i / 20) * Math.PI;
    t.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]);
  }
  return garis(t);
}
// Sudut-sudut sirip yang terlihat
function sudutTerlihatY(jumlah: number) {
  const hasil: number[] = [];
  for (let i = 0; i < jumlah; i++) {
    const a = (i / jumlah) * Math.PI * 2;
    if (Math.cos(a - HADAP_Y) > 0.2) hasil.push(a);
  }
  return hasil;
}

// =====================================================================
// LANTAI
// =====================================================================
function gambarLantai() {
  const o: string[] = [];
  o.push(S(slabOf(LANTAI, -12, 12, P, 8, 1.6), { tone: "lo" }));
  o.push(lineSvg(planOutline(insetPlan(LANTAI, 5), 0, P), { tone: "faint" })); // alur
  const sekrup = corners(LANTAI, 10);
  o.push(sekrup.map(([x, y]) => lineSvg(ring(x, y, 2.2, 0, P, 16), { tone: "lo" })).join(""));
  o.push(dotsSvg(sekrup.map(([x, y]) => iso([x, y, 0], P)), { size: 0.5, tone: "mid" }));
  // Penggaris jalur di tepi depan: jarak tempuh paket, penanda segitiga di tiap stasiun
  const pita: Plan = { x: -125, y: 51, w: 350, d: 7, r: 1 };
  o.push(S(slabOf(pita, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const t = topTicks(pita.x + 3, pita.x + pita.w - 3, 5, 5, pita.y + 0.8, 0.6, [1.8, 3.4], P);
  o.push(lineSvg(t.minor, { tone: "lo" }) + lineSvg(t.major, { tone: "mid" }));
  for (const x of [POSISI.Diproses, GERBANG_X, POSISI.Selesai]) {
    const segitiga: Point3[] = [[x - 2.2, pita.y + pita.d - 0.8, 0.6], [x + 2.2, pita.y + pita.d - 0.8, 0.6], [x, pita.y + pita.d - 4.2, 0.6]];
    o.push(lineSvg(garis(segitiga, true), { tone: "hi" }));
  }
  return o.join("");
}

// =====================================================================
// RANGKA BAWAH, MEJA KEMAS, TIANG GERBANG BELAKANG (diurutkan menurut kedalaman)
// =====================================================================
type Benda = { pusat: Point3; svg: string };

function rangkaBawah(): Benda[] {
  const b: Benda[] = [];
  const KAKI_X = [-130, 0, 130];
  for (const x of KAKI_X) {
    for (const y of [-24, 24]) {
      b.push({
        pusat: [x, y, 14],
        svg:
          kakiPenyetel(x, y) +
          S(tiang(x, y, 3, 4, 28.2), { inner: lineSvg(sideSeam({ x: x - 3, y: y - 3, w: 6, d: 6, r: 0.9 }, 9, P, 3), { tone: "faint" }) }) +
          dotsSvg([iso([x - 1.4, y + 3, 24], P), iso([x + 1.4, y + 3, 24], P)], { size: 0.45, tone: "mid" }),
      });
    }
    // Palang silang (sepanjang y) di antara sepasang kaki
    b.push({ pusat: [x, 0, 13], svg: S(prismaRebah(persegi(x, 13, 2), "y", -21, 21, P)) });
  }
  // Palang memanjang (sepanjang x) di sisi belakang dan depan
  for (const y of [-24, 24]) {
    for (const [x0, x1] of [[-127, -3], [3, 127]] as const) {
      b.push({ pusat: [(x0 + x1) / 2, y, 13], svg: S(prismaRebah(persegi(y, 13, 2), "x", x0, x1, P)) });
    }
  }
  // Kaki rak penerima + palang silang
  for (const x of [170, 230]) {
    for (const y of [-22.75, 22.75]) b.push({ pusat: [x, y, 20], svg: kakiPenyetel(x, y) + S(tiang(x, y, 2.5, 4, 37)) });
    b.push({ pusat: [x, 0, 15], svg: S(prismaRebah(persegi(x, 15, 1.7), "y", -20.25, 20.25, P)) });
  }
  b.push({ pusat: [-71, -46, 20], svg: mejaKemas() });
  b.push({ pusat: [15, -33.5, 43], svg: S(tiang(15, -33.5, 3.5, 0, 86)) + S(slabOf({ x: 9, y: -39.5, w: 12, d: 12, r: 1.4 }, 0, 2.4, P, 4, 0.5), { tone: "lo" }) });
  return b;
}

function mejaKemas() {
  const o: string[] = [];
  const atas: Plan = { x: -102, y: -62, w: 62, d: 30, r: 2 };
  const kaki = corners(atas, 3);
  const urut = [...kaki].sort((a, c) => kedalaman([a[0], a[1], 0]) - kedalaman([c[0], c[1], 0]));
  const rak: Plan = { x: -100.5, y: -60.5, w: 59, d: 27, r: 1.2 };
  // Kaki belakang dulu, lalu rak bawah, lalu kaki depan
  for (const [x, y] of urut.slice(0, 2)) o.push(S(tiang(x, y, 1.5, 0, 36)));
  o.push(S(slabOf(rak, 12, 1.5, P, 4, 0.3), { tone: "lo" }));
  // Lembaran karton lipat di rak bawah
  o.push(S(slabOf({ x: -96, y: -57, w: 26, d: 20, r: 0.6 }, 13.5, 2.2, P, 3, 0.2), { tone: "lo", crease: "none" }));
  for (const [x, y] of urut.slice(2)) o.push(S(tiang(x, y, 1.5, 0, 36)));
  o.push(S(slabOf(atas, 36, 3, P, 6, 0.6), { inner: lineSvg(sideSeam(atas, 37.5, P, 6), { tone: "faint" }) }));
  // Tumpukan karton datar (3 lembar, sedikit bergeser)
  [[-98, -58], [-97, -57.4], [-97.6, -58.6]].forEach(([x, y], i) => {
    o.push(S(slabOf({ x: x!, y: y!, w: 24, d: 18, r: 0.5 }, 39 + i * 1.7, 1.7, P, 3, 0.2), { tone: "lo", crease: "none" }));
  });
  // Dispenser selotip: dudukan + gulungan + gigi pemotong
  o.push(S(slabOf({ x: -58, y: -57, w: 15, d: 8, r: 1 }, 39, 3, P, 4, 0.4)));
  const gul = lingkaran([-52, 47.5], 4.4);
  o.push(S(prismaRebah(gul, "y", -55.6, -50, P), { inner: lineSvg(garis(lingkaran([-52, 47.5], 1.8).map(([a, z]) => [a, -50, z] as Point3), true), { tone: "lo" }) }));
  o.push(S(slabOf({ x: -45.4, y: -56, w: 2, d: 6, r: 0.3 }, 42, 3.2, P, 3), { tone: "lo" }));
  // Tiang lengan pengemas: flens bersekrup + batang + sambungan
  o.push(S(cylinder(-70, -54, 4.2, 39, 1.6, P, 28), { tone: "lo" }));
  o.push(dotsSvg(titik([[-73, -51.6, 40.6], [-67, -51.6, 40.6]]), { size: 0.45, tone: "mid" }));
  o.push(S(cylinder(-70, -54, 2.6, 40.6, 56, P, 24), { crease: "none", inner: lineSvg(sideArc(-70, -54, 2.6, 70, P, 16), { tone: "faint" }) }));
  o.push(S(slabOf({ x: -74.5, y: -58.5, w: 9, d: 9, r: 1.2 }, 96.6, 7.4, P, 4, 0.5), { inner: lineSvg(sideSeam({ x: -74.5, y: -58.5, w: 9, d: 9, r: 1.2 }, 100.3, P, 4), { tone: "faint" }) }));
  o.push(dotsSvg(titik([[-72.4, -49.5, 98.6], [-67.6, -49.5, 98.6]]), { size: 0.45, tone: "mid" }));
  return o.join("");
}

// =====================================================================
// KANAL RANGKA (profil C), SABUK, ROL RAK
// =====================================================================
// Profil C untuk kanal depan dalam bidang [y, z]; dicerminkan untuk kanal belakang
const PROFIL_C: Titik2[] = [
  [21, 28], [27, 28], [27, 32], [25.5, 32], [25.5, 29.5], [22.5, 29.5], [22.5, 43.5], [25.5, 43.5], [25.5, 41], [27, 41], [27, 45], [21, 45],
];
const cermin = (b: Titik2[]): Titik2[] => b.map(([y, z]) => [-y, z] as Titik2).reverse();

function kanal(depan: boolean) {
  const profil = depan ? PROFIL_C : cermin(PROFIL_C);
  const p = prismaRebah(profil, "x", -RAIL_X, RAIL_X, P);
  if (!depan) return S(p);
  // Baut di dasar kanal (terlihat di antara bibir kanal)
  const baut = dotsSvg([-130, -90, -50, -10, 30, 70, 110].map((x) => iso([x, 22.5, 36.5], P)), { size: 0.5, tone: "mid" });
  return S(p) + baut;
}

function sabuk() {
  // Sabuk melingkari dua rol: stadion di bidang x–z, tebal sepanjang y
  const r = ROL_R;
  const bentuk: Titik2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = -Math.PI / 2 + (i / 12) * Math.PI;
    bentuk.push([ROL_X + r * Math.cos(t), SABUK_Z - r + r * Math.sin(t)]);
  }
  for (let i = 0; i <= 12; i++) {
    const t = Math.PI / 2 + (i / 12) * Math.PI;
    bentuk.push([-ROL_X + r * Math.cos(t), SABUK_Z - r + r * Math.sin(t)]);
  }
  return S(prismaRebah(bentuk, "y", -20, 20, P), { crease: "lo" });
}

// Tekstur sabuk: garis melintang setiap 6 satuan, dari tepi belakang ke tepi depan permukaan atas.
// Dihitung ulang sesuai geseran sabuk (hanya garis yang ada di atas sabuk), jadi tidak perlu clip.
export const JARAK_GARIS_SABUK = 6;
export function garisSabuk(geser: number) {
  const g = ((geser % JARAK_GARIS_SABUK) + JARAK_GARIS_SABUK) % JARAK_GARIS_SABUK;
  const o: string[] = [];
  for (let x = -ROL_X + 1 + g; x <= ROL_X - 1; x += JARAK_GARIS_SABUK) o.push(garis([[x, -20, SABUK_Z], [x, 20, SABUK_Z]]));
  return o.join("");
}

function rakRol() {
  const o: string[] = [];
  // Batang samping belakang
  o.push(S(prismaRebah(rect(-24.5, 37, -21, 46), "x", 162, 236, P)));
  for (const x of [168, 180, 192, 204, 216, 228]) {
    o.push(S(prismaRebah(lingkaran([x, 41], 3, 20), "y", -21, 21, P), { inner: lineSvg(garis(lingkaran([x, 41], 1.1, 12).map(([a, z]) => [a, 21, z] as Point3), true), { tone: "lo" }) }));
  }
  return o.join("");
}

// Batang samping depan rak + papan penahan (dengan centang) + lampu
function rakDepan() {
  const o: string[] = [];
  o.push(S(prismaRebah(rect(21, 37, 24.5, 46), "x", 162, 236, P), { inner: lineSvg(garis([[162, 24.5, 39], [236, 24.5, 39]]), { tone: "faint" }) }));
  o.push(dotsSvg([168, 180, 192, 204, 216, 228].map((x) => iso([x, 24.5, 41], P)), { size: 0.5, tone: "mid" }));
  const papan: Plan = { x: 236, y: -25, w: 4, d: 50, r: 0.8 };
  o.push(S(slabOf(papan, 37, 27, P, 3, 0.4), { inner: lineSvg(sideSeam(papan, 48, P, 3), { tone: "faint" }) }));
  o.push(dotsSvg(titik([[240, -20, 42], [240, 20, 42], [240, -20, 60], [240, 20, 60]]), { size: 0.5, tone: "mid" }));
  // Bingkai papan centang (selalu ada) + centang (muncul saat Selesai)
  o.push(lineSvg(garis([[240, -13, 46], [240, 13, 46], [240, 13, 61], [240, -13, 61]], true), { tone: "lo" }));
  const centang = pitaCentang();
  o.push(`<g class="pk-centang">${S(prismaRebah(centang, "x", 240, 240.4, P), { tone: "hi", crease: "none", className: "pk-tinta" })}</g>`);
  o.push(lampu(238, 18, 64, 2));
  return o.join("");
}

function pitaCentang(): Titik2[] {
  // Centang tebal di bidang [y, z] papan (x = 240)
  const a: Titik2 = [-7, 54];
  const b: Titik2 = [-2.5, 49.5];
  const c: Titik2 = [8, 58.5];
  const w = 1.4;
  const norm = (p: Titik2, q: Titik2): Titik2 => {
    const dy = q[0] - p[0];
    const dz = q[1] - p[1];
    const l = Math.hypot(dy, dz);
    return [(-dz / l) * w, (dy / l) * w];
  };
  const n1 = norm(a, b);
  const n2 = norm(b, c);
  return [
    [a[0] + n1[0], a[1] + n1[1]], [b[0] + n1[0] * 0.2, b[1] + w * 1.4], [c[0] + n2[0], c[1] + n2[1]],
    [c[0] - n2[0], c[1] - n2[1]], [b[0], b[1] - w * 1.2], [a[0] - n1[0], a[1] - n1[1]],
  ];
}

// =====================================================================
// LAMPU STASIUN (indeks 0 = Diproses, 1 = Dikirim, 2 = Selesai)
// =====================================================================
function lampu(x: number, y: number, z: number, i: number) {
  return (
    S(cylinder(x, y, 2.2, z, 1.4, P, 20), { tone: "mid" }) +
    `<g class="pk-lampu" data-lampu="${i}">${S(cylinder(x, y, 1.7, z + 1.4, 2.8, P, 20, 0.5), { tone: "mid", crease: "faint" })}</g>`
  );
}

// =====================================================================
// LASER GERBANG
// =====================================================================
const KEPALA_PINDAI: Point3 = [15, 0, 81];
export const LASER_SABUK =
  `<g class="pk-laser pk-laser--sabuk">` +
  lineSvg(garis([[15, -20, SABUK_Z], [15, 21.4, SABUK_Z]]), { tone: "hi" }) +
  lineSvg(garis([KEPALA_PINDAI, [15, -20, SABUK_Z]]), { tone: "lo" }) +
  lineSvg(garis([KEPALA_PINDAI, [15, 21.4, SABUK_Z]]), { tone: "lo" }) +
  `</g>`;
const ATAS_PAKET = SABUK_Z + PAKET.tinggi;
export const LASER_PAKET =
  `<g class="pk-laser pk-laser--paket">` +
  lineSvg(garis([[15, -16, ATAS_PAKET], [15, 16, ATAS_PAKET]]), { tone: "hi" }) +
  lineSvg(garis([KEPALA_PINDAI, [15, -16, ATAS_PAKET]]), { tone: "lo" }) +
  lineSvg(garis([KEPALA_PINDAI, [15, 16, ATAS_PAKET]]), { tone: "lo" }) +
  `</g>`;

// =====================================================================
// LENGAN PENGEMAS (di atas sabuk, digambar setelah paket)
// =====================================================================
function lenganPengemas() {
  const o: string[] = [];
  o.push(S(prismaRebah(rect(-72.5, 97.5, -67.5, 102.5), "y", -49.5, 4, P), { inner: lineSvg(garis([[-67.5, -49.5, 100], [-67.5, 4, 100]]), { tone: "faint" }) }));
  const kepala: Plan = { x: -77, y: -7, w: 14, d: 13, r: 1.2 };
  o.push(S(slabOf(kepala, 80, 17.5, P, 4, 0.5), { inner: lineSvg(sideSeam(kepala, 84, P, 4), { tone: "faint" }) }));
  o.push(dotsSvg(titik([[-74, 6, 94], [-66, 6, 94]]), { size: 0.45, tone: "mid" }));
  // Rol penekan di bawah kepala
  o.push(S(prismaRebah(lingkaran([-0.5, 78.4], 1.6, 16), "x", -75, -65, P), { tone: "mid", crease: "faint" }));
  // Gulungan selotip di sisi kepala (+x), dengan lubang inti
  o.push(S(prismaRebah(lingkaran([-0.5, 89], 6, 32), "x", -63, -57.5, P), {
    inner: lineSvg(garis(lingkaran([-0.5, 89], 2.6, 20).map(([y, z]) => [-57.5, y, z] as Point3), true), { tone: "lo" }) + lineSvg(garis(lingkaran([-0.5, 89], 4.6, 28).map(([y, z]) => [-57.5, y, z] as Point3), true), { tone: "faint" }),
  }));
  o.push(lampu(-70, -54, 104, 0));
  return o.join("");
}

// =====================================================================
// GERBANG PEMINDAI (bagian depan)
// =====================================================================
function gerbangDepan() {
  const o: string[] = [];
  o.push(S(slabOf({ x: 9, y: 27.5, w: 12, d: 12, r: 1.4 }, 0, 2.4, P, 4, 0.5), { tone: "lo" }));
  o.push(dotsSvg(titik([[11, 39.5, 1.6], [19, 39.5, 1.6]]), { size: 0.45, tone: "mid" }));
  o.push(S(tiang(15, 33.5, 3.5, 2.4, 86), { inner: lineSvg(sideSeam({ x: 11.5, y: 30, w: 7, d: 7, r: 1 }, 60, P, 3), { tone: "faint" }) }));
  // Kepala pemindai di bawah palang, dengan jendela di muka +x
  o.push(S(slabOf({ x: 9, y: -9, w: 12, d: 18, r: 1.2 }, 81, 5, P, 4, 0.4), { inner: lineSvg(garis([[21, -6, 82.6], [21, 6, 82.6], [21, 6, 84.4], [21, -6, 84.4]], true), { tone: "lo" }) }));
  const palang: Plan = { x: 8, y: -38, w: 14, d: 76, r: 1.5 };
  o.push(S(slabOf(palang, 86, 9, P, 4, 0.6), { inner: lineSvg(sideSeam(palang, 89, P, 4), { tone: "faint" }) }));
  // Dua panah ">>" (arah kirim) di muka depan palang
  const panah = (x0: number) =>
    lineSvg(garis(([[0, 0], [2.4, 0], [5, 2.8], [2.4, 5.6], [0, 5.6], [2.6, 2.8]] as Titik2[]).map(([u, v]) => [x0 + u, 38, 89.6 + v] as Point3), true), { tone: "mid" });
  o.push(panah(9.6) + panah(15.4));
  o.push(dotsSvg(titik([[10, 38, 87.6], [20, 38, 87.6], [10, 38, 93.4], [20, 38, 93.4]]), { size: 0.4, tone: "mid" }));
  o.push(lampu(15, 30, 95, 1));
  return o.join("");
}

// =====================================================================
// MOTOR (ujung kiri, sisi depan) & PANEL LAMPU
// =====================================================================
function motorDanBantalan() {
  const o: string[] = [];
  // Rumah bantalan rol kanan
  o.push(S(prismaRebah(lingkaran([ROL_X, 38], 5, 28), "y", 27, 30.4, P), { tone: "mid" }));
  o.push(S(prismaRebah(lingkaran([ROL_X, 38], 2.2, 16), "y", 30.4, 32, P), { tone: "mid", crease: "lo" }));
  o.push(dotsSvg(titik([[ROL_X - 3.4, 30.4, 39.5], [ROL_X + 3.4, 30.4, 36.5]]), { size: 0.45, tone: "mid" }));
  // Alas motor
  const alas: Plan = { x: -159, y: 41, w: 18, d: 16, r: 1.6 };
  o.push(S(slabOf(alas, 0, 28.5, P, 4, 0.6), { tone: "lo", inner: lineSvg(sideSeam(alas, 6, P, 4), { tone: "faint" }) }));
  o.push(dotsSvg(titik([[-156, 57, 25], [-144, 57, 25]]), { size: 0.45, tone: "mid" }));
  // Kotak roda gigi di luar kanal
  const gir: Plan = { x: -160, y: 27, w: 20, d: 11.5, r: 1.6 };
  o.push(S(slabOf(gir, 29.5, 17.5, P, 4, 0.6), { inner: lineSvg(sideSeam(gir, 38, P, 4), { tone: "faint" }) }));
  o.push(dotsSvg(titik([[-157.5, 38.5, 31.5], [-142.5, 38.5, 31.5], [-157.5, 38.5, 44.5], [-142.5, 38.5, 44.5]]), { size: 0.45, tone: "mid" }));
  // Badan motor: silinder rebah dengan sirip pendingin di antara dua sambungan
  const cx = -150;
  const cz = 38;
  const R = 8.6;
  const sirip = sudutTerlihatY(28).map((a) => garis([[cx + R * Math.cos(a), 41.5, cz + R * Math.sin(a)], [cx + R * Math.cos(a), 56.5, cz + R * Math.sin(a)]]));
  o.push(S(prismaRebah(lingkaran([cx, cz], R, 40), "y", 38.5, 60, P), {
    inner: lineSvg(busurY(cx, cz, R, 41.5) + busurY(cx, cz, R, 56.5), { tone: "lo" }) + lineSvg(sirip.join(""), { tone: "faint" }),
  }));
  // Kotak terminal di atas motor
  const kt: Plan = { x: -155.5, y: 45, w: 11, d: 9, r: 1 };
  o.push(S(slabOf(kt, 45.5, 5.4, P, 3, 0.4)));
  o.push(dotsSvg(titik([[-153.6, 46.8, 50.9], [-146.4, 52.2, 50.9]]), { size: 0.4, tone: "mid" }));
  // Tutup kipas dengan kisi melingkar
  const kisi: string[] = [];
  for (const r of [2.4, 4.6, 6.8]) kisi.push(garis(lingkaran([cx, cz], r, 28).map(([a, z]) => [a, 64, z] as Point3), true));
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    kisi.push(garis([[cx + 2.4 * Math.cos(t), 64, cz + 2.4 * Math.sin(t)], [cx + 6.8 * Math.cos(t), 64, cz + 6.8 * Math.sin(t)]]));
  }
  o.push(S(prismaRebah(lingkaran([cx, cz], 8.1, 40), "y", 60, 64, P), { inner: lineSvg(kisi.join(""), { tone: "lo" }) }));
  return o.join("");
}

function panel() {
  const o: string[] = [];
  o.push(S(slabOf({ x: 88, y: 39, w: 14, d: 11, r: 1.2 }, 0, 2, P, 4, 0.4), { tone: "lo" }));
  o.push(S(tiang(95, 44.5, 3.5, 2, 30)));
  const kotak: Plan = { x: 79, y: 38, w: 32, d: 13, r: 1.6 };
  o.push(S(slabOf(kotak, 30, 24, P, 4, 0.8), { inner: lineSvg(sideSeam(kotak, 52, P, 4), { tone: "faint" }) }));
  // Pintu panel (garis tertutup) + 4 sekrup
  o.push(lineSvg(garis([[81.5, 51, 32.5], [108.5, 51, 32.5], [108.5, 51, 50], [81.5, 51, 50]], true), { tone: "faint" }));
  o.push(dotsSvg(titik([[83, 51, 34], [107, 51, 34], [83, 51, 48.5], [107, 51, 48.5]]), { size: 0.4, tone: "mid" }));
  // Tiga lampu indikator + garis label di bawahnya
  [86, 95, 104].forEach((x, i) => {
    o.push(S(prismaRebah(lingkaran([x, 43.5], 3.4, 24), "y", 51, 51.8, P), { tone: "mid" }));
    o.push(`<g class="pk-lampu" data-lampu="${i}">${S(prismaRebah(lingkaran([x, 43.5], 2.5, 24), "y", 51.8, 53.2, P), { tone: "mid", crease: "faint" })}</g>`);
    o.push(lineSvg(garis([[x - 2.6, 51, 37.6], [x + 2.6, 51, 37.6]]), { tone: "lo", free: true }));
  });
  // Tombol berhenti darurat di atas
  o.push(S(cylinder(104, 44.5, 2, 54, 1.6, P, 20), { tone: "lo" }));
  o.push(S(cylinder(104, 44.5, 3.2, 55.6, 1.8, P, 24, 0.6), { tone: "mid" }));
  return o.join("");
}

// =====================================================================
// PAKET (dibangun di x = 0; digeser & dimiringkan dari komponen)
// =====================================================================
export function gambarPaket(nomor: string) {
  const { panjang: L, lebar: D, tinggi: H } = PAKET;
  const x0 = -L / 2;
  const y0 = -D / 2;
  const z0 = SABUK_Z;
  const z1 = z0 + H;
  const o: string[] = [];
  const badan: Plan = { x: x0, y: y0, w: L, d: D, r: 1.4 };
  // Garis lipatan tutup karton di sisi depan, 2 satuan di bawah tepi atas (melingkar ke ujung)
  o.push(S(slabOf(badan, z0, H, P, 4, 0.7), { tone: "hi", crease: "lo", className: "pk-karton", inner: lineSvg(sideSeam(badan, z1 - 2.2, P, 4), { tone: "faint" }) }));
  // Selotip di atas dan turun di ujung +x
  o.push(S(slabOf({ x: x0, y: -3.5, w: L, d: 7, r: 0 }, z1, 0.35, P, 1), { tone: "lo", crease: "none", className: "pk-selotip" }));
  o.push(S(prismaRebah(rect(-3.5, z1 - 12, 3.5, z1 + 0.35), "x", L / 2, L / 2 + 0.35, P), { tone: "lo", crease: "none", className: "pk-selotip" }));
  // Label alamat di atas + tiga garis teks
  const label: Plan = { x: x0 + 4, y: y0 + 2.5, w: 17, d: 9, r: 0.6 };
  o.push(S(slabOf(label, z1, 0.3, P, 3), { tone: "lo", crease: "none" }));
  o.push(lineSvg(lineOnTop([label.x + 2, label.y + 2.4], [label.x + 13, label.y + 2.4], z1 + 0.3, P) + lineOnTop([label.x + 2, label.y + 4.5], [label.x + 10, label.y + 4.5], z1 + 0.3, P) + lineOnTop([label.x + 2, label.y + 6.6], [label.x + 12, label.y + 6.6], z1 + 0.3, P), { tone: "lo", free: true }));
  // Barcode di sisi depan (garis berakhir di bingkai)
  const yb = D / 2;
  const bz0 = z0 + 3.5;
  const bz1 = z0 + 10;
  o.push(lineSvg(garis([[x0 + 4, yb, bz0], [x0 + 22, yb, bz0], [x0 + 22, yb, bz1], [x0 + 4, yb, bz1]], true), { tone: "lo" }));
  const batang: string[] = [];
  [1.2, 2.1, 2.7, 4, 4.8, 5.4, 6.9, 7.6, 9, 9.5, 10.8, 12.2, 12.8, 14.1, 15, 16.4].forEach((u) => batang.push(garis([[x0 + 4 + u, yb, bz0], [x0 + 4 + u, yb, bz1]])));
  o.push(lineSvg(batang.join(""), { tone: "mid" }));
  // Stiker pink bertuliskan nomor pesanan (sisi depan, menghadap penonton)
  const stiker = kotakBulat(x0 + 4.5, z0 + 13.5, L / 2 - 4.5, z1 - 5, 1.6);
  o.push(S(prismaRebah(stiker, "y", yb, yb + 0.3, P), { tone: "mid", crease: "none", className: "pk-stiker" }));
  o.push(`<g class="pk-nomor">${faceTextSvg(sideMatrix([0, yb + 0.3], z0 + 16.6, P, "left"), nomor, { size: 6, tone: "hi", anchor: "middle" })}</g>`);
  // Tanda "sisi ini di atas" (dua panah) di ujung +x
  const panahAtas = (yc: number) =>
    lineSvg(garis(([[-1, 0], [1, 0], [1, 4], [2.4, 4], [0, 7], [-2.4, 4], [-1, 4]] as Titik2[]).map(([u, v]) => [L / 2, yc + u, z0 + 5 + v] as Point3), true), { tone: "lo" });
  o.push(panahAtas(-9) + panahAtas(9));
  // Tanda silang pink (hanya tampil saat dibatalkan)
  const silang = tandaSilang(0, z0 + 15.5, 11, 2.1);
  o.push(`<g class="pk-silang">${S(prismaRebah(silang, "y", yb + 0.3, yb + 0.7, P), { tone: "hi", crease: "none", className: "pk-silang-isi" })}</g>`);
  return o.join("");
}

// Poligon "X" (12 titik) di bidang [x, z]
function tandaSilang(cx: number, cz: number, L: number, t: number): Titik2[] {
  const plus: Titik2[] = [[t, L], [-t, L], [-t, t], [-L, t], [-L, -t], [-t, -t], [-t, -L], [t, -L], [t, -t], [L, -t], [L, t], [t, t]];
  const c = Math.SQRT1_2;
  return plus.map(([a, b]) => [cx + (a - b) * c, cz + (a + b) * c * 0.78] as Titik2);
}

// =====================================================================
// SUSUNAN AKHIR
// =====================================================================
const urutKedalaman = (daftar: Benda[]) => [...daftar].sort((a, b) => kedalaman(a.pusat) - kedalaman(b.pusat)).map((b) => b.svg).join("");

export const HALO = `<path class="iso-halo" d="${haloOf(LANTAI, -12, 12, P)}"/>`;

// Lapisan di belakang paket (statis)
export const BELAKANG = gambarLantai() + urutKedalaman(rangkaBawah()) + kanal(false) + rakRol() + sabuk();
// Lapisan di depan paket (statis): lengan pengemas, kanal depan, rak depan, gerbang, motor, panel
export const DEPAN = lenganPengemas() + kanal(true) + rakDepan() + gerbangDepan() + motorDanBantalan() + panel();

// Titik poros miring saat dibatalkan: rusuk bawah ujung +x paket (koordinat paket di x = 0)
export const POROS_MIRING: Point3 = [PAKET.panjang / 2, 0, SABUK_Z];

export const LABEL_GAMBAR_DASAR =
  "Konveyor sabuk dengan tiga stasiun: meja kemas (Diproses), gerbang pemindai (Dikirim), dan rak penerima (Selesai).";
