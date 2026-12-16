/*
  Tambahan kecil untuk iso-kit: prisma yang "rebah".
  iso-kit hanya mengekstrusi denah lantai ke atas (sumbu z). Konveyor butuh bentuk yang berdiri di
  bidang tegak lalu diekstrusi ke samping: sabuk, kanal rangka, rol, motor, stiker di sisi paket.
  Aturannya sama dengan extrude() di kit: tutup depan = "top" (lebih terang), sisi yang menghadap
  penonton diberi 4 nada bayangan, garis luar = siluet, lipatan = sambungan tutup dengan sisi.
*/
import { cameraOf, iso, pathOf, type Flat, type Point3, type Projection, type SolidPaths } from "./iso-kit";

// Titik 2D di bidang tegak: [a, z]. a = x untuk prisma sepanjang y, a = y untuk prisma sepanjang x.
export type Titik2 = [number, number];
export type Sumbu = "x" | "y";

const NADA = 4;

function luas(titik: Array<Flat | Titik2>) {
  let jumlah = 0;
  for (let i = 0; i < titik.length; i++) {
    const [ax, ay] = titik[i]!;
    const [bx, by] = titik[(i + 1) % titik.length]!;
    jumlah += ax * by - bx * ay;
  }
  return jumlah / 2;
}
const searah = (titik: Flat[]) => (luas(titik) < 0 ? [...titik].reverse() : titik);

// Rangkaian indeks berurutan yang nilainya sama dengan `mau` (seperti runsOf di kit)
function rangkaian(tanda: boolean[], mau: boolean) {
  const n = tanda.length;
  const hasil: number[][] = [];
  const mulai = tanda.findIndex((f, i) => f !== tanda[(i + n - 1) % n]);
  if (mulai < 0) return tanda[0] === mau ? [Array.from({ length: n + 1 }, (_, i) => i % n)] : [];
  let run: number[] | null = null;
  for (let s = 0; s < n; s++) {
    const i = (mulai + s) % n;
    if (tanda[i] === mau) {
      if (!run) run = [i];
      run.push((i + 1) % n);
    } else if (run) {
      hasil.push(run);
      run = null;
    }
  }
  if (run) hasil.push(run);
  return hasil;
}

// Titik bidang [a, z] + posisi s di sumbu ekstrusi → titik dunia
export const keDunia = (sumbu: Sumbu, [a, z]: Titik2, s: number): Point3 => (sumbu === "y" ? [a, s, z] : [s, a, z]);

/** Prisma dari poligon `bentuk` (boleh cekung) di bidang tegak, diekstrusi dari s0 ke s1 (s1 = sisi yang terlihat). */
export function prismaRebah(bentuk: Titik2[], sumbu: Sumbu, s0: number, s1: number, P: Projection): SolidPaths {
  const n = bentuk.length;
  const ccw = luas(bentuk) > 0;
  const { sinA, cosA, sinE, cosE } = cameraOf(P);
  const V: Point3 = [cosA * cosE, sinA * cosE, sinE]; // arah ke penonton
  const L: Point3 = [-sinA * 0.8, cosA * 0.8, 0.6]; // cahaya kit + sedikit dari atas

  const normal = bentuk.map(([aa, az], i) => {
    const [ba, bz] = bentuk[(i + 1) % n]!;
    const da = ba - aa;
    const dz = bz - az;
    const p = Math.hypot(da, dz) || 1;
    const [na, nz] = ccw ? [dz / p, -da / p] : [-dz / p, da / p];
    return (sumbu === "y" ? [na, 0, nz] : [0, na, nz]) as Point3;
  });
  const dot = (u: Point3, v: Point3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const hadap = normal.map((nn) => dot(nn, V) > 1e-9);

  const depan = bentuk.map((t) => iso(keDunia(sumbu, t, s1), P));
  const belakang = bentuk.map((t) => iso(keDunia(sumbu, t, s0), P));

  const garisLuar: string[] = [];
  const lipatan: string[] = [];
  for (const run of rangkaian(hadap, false)) garisLuar.push(pathOf(run.map((i) => depan[i]!)));
  for (const run of rangkaian(hadap, true)) {
    lipatan.push(pathOf(run.map((i) => depan[i]!)));
    garisLuar.push(pathOf(run.map((i) => belakang[i]!)));
  }
  for (let i = 0; i < n; i++) if (hadap[(i + n - 1) % n] !== hadap[i]) garisLuar.push(pathOf([depan[i]!, belakang[i]!]));

  // Isi = tutup depan + tutup belakang + sisi terlihat (aman untuk bentuk cekung)
  const isi = [pathOf(searah(depan), true), pathOf(searah(belakang), true)];
  const ember: string[][] = Array.from({ length: NADA }, () => []);
  for (let i = 0; i < n; i++) {
    if (!hadap[i]) continue;
    const j = (i + 1) % n;
    const quad = pathOf(searah([depan[i]!, depan[j]!, belakang[j]!, belakang[i]!]), true);
    isi.push(quad);
    const terang = (dot(normal[i]!, L) + 1) / 2;
    ember[Math.min(NADA - 1, Math.max(0, Math.floor(terang * NADA)))]!.push(quad);
  }

  return {
    fill: isi.join(""),
    outline: garisLuar.join(""),
    crease: lipatan.join(""),
    top: pathOf(searah(depan), true),
    shades: ember.map((p) => p.join("")),
  };
}

// Titik-titik busur di bidang [a, z]; sudut derajat, 0 = arah +a, 90 = arah +z
export function busur(pusat: Titik2, r: number, dari: number, ke: number, langkah = 16): Titik2[] {
  const hasil: Titik2[] = [];
  for (let i = 0; i <= langkah; i++) {
    const t = ((dari + ((ke - dari) * i) / langkah) * Math.PI) / 180;
    hasil.push([pusat[0] + r * Math.cos(t), pusat[1] + r * Math.sin(t)]);
  }
  return hasil;
}

export const lingkaran = (pusat: Titik2, r: number, langkah = 28) => busur(pusat, r, 0, 360, langkah).slice(0, -1);

// Persegi panjang bersudut bulat di bidang [a, z]
export function kotakBulat(a0: number, z0: number, a1: number, z1: number, r: number, langkah = 4): Titik2[] {
  return [
    ...busur([a1 - r, z0 + r], r, -90, 0, langkah),
    ...busur([a1 - r, z1 - r], r, 0, 90, langkah),
    ...busur([a0 + r, z1 - r], r, 90, 180, langkah),
    ...busur([a0 + r, z0 + r], r, 180, 270, langkah),
  ];
}

/**
 * Matriks SVG untuk memutar benda di bidang x–z sebesar `derajat` di sekitar `poros`.
 * Proyeksi kit linear, jadi putaran di bidang itu = satu transformasi afin di layar.
 */
export function matriksPutar(P: Projection, poros: Point3, derajat: number) {
  const o = iso([0, 0, 0], P);
  const ex = iso([1, 0, 0], P);
  const ez = iso([0, 0, 1], P);
  const ux: Flat = [ex[0] - o[0], ex[1] - o[1]];
  const uz: Flat = [ez[0] - o[0], ez[1] - o[1]];
  const det = ux[0] * uz[1] - uz[0] * ux[1];
  const inv = [uz[1] / det, -uz[0] / det, -ux[1] / det, ux[0] / det];
  const t = (derajat * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const AR = [ux[0] * c + uz[0] * s, -ux[0] * s + uz[0] * c, ux[1] * c + uz[1] * s, -ux[1] * s + uz[1] * c];
  const m00 = AR[0]! * inv[0]! + AR[1]! * inv[2]!;
  const m01 = AR[0]! * inv[1]! + AR[1]! * inv[3]!;
  const m10 = AR[2]! * inv[0]! + AR[3]! * inv[2]!;
  const m11 = AR[2]! * inv[1]! + AR[3]! * inv[3]!;
  const p = iso(poros, P);
  const tx = p[0] - (m00 * p[0] + m01 * p[1]);
  const ty = p[1] - (m10 * p[0] + m11 * p[1]);
  const f = (v: number) => Math.round(v * 1e4) / 1e4;
  return `matrix(${f(m00)} ${f(m10)} ${f(m01)} ${f(m11)} ${f(tx)} ${f(ty)})`;
}
