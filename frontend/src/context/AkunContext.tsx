import { kosongkanPesanan } from "../data/pesanan";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { API_URL } from "../data/katalog";

/*
  AkunContext — tersambung ke Backend Express + Supabase untuk Daftar, Masuk, dan Cek Sesi (/api/auth/*).
  Fungsi pembantu localStorage/hash tetap dipertahankan agar file lain (autentikasiApi, adminApi)
  tetap berjalan tanpa error sampai fitur Google & OTP ikut disambungkan ke Backend.
*/

// role mengikuti kontrak-api.md: akun dari form Daftar selalu "pembeli"
export type Role = "pembeli" | "admin";
export type Pengguna = { id?: number; nama: string; email: string; role: Role };

// salt/hash kosong ("") = akun yang dibuat lewat Google dan belum punya kata sandi
export type AkunTersimpan = Pengguna & { salt: string; hash: string; dibuat: string; metode?: "sandi" | "google" };
export type ProfilGoogle = { nama: string; email: string };

type IsiAkun = {
  pengguna: Pengguna | null;
  daftar: (data: { nama: string; email: string; sandi: string }) => Promise<string | null>; // null = berhasil, teks = pesan salah
  masuk: (email: string, sandi: string) => Promise<string | null>;
  masukGoogle: (credential: string) => Promise<string | null>; // kirim token asli dari Google ke POST /api/auth/google
  keluar: () => void;
};

export const KUNCI_PENGGUNA = "akun-pengguna";
const KUNCI_SESI = "akun-sesi";
export const KUNCI_TOKEN = "akun-token";
const PUTARAN = 120_000;

// ---------- Penyimpanan (dibungkus try/catch: mode privat / penyimpanan diblokir) ----------
export function baca<T>(kunci: string, cadangan: T): T {
  try {
    const t = localStorage.getItem(kunci);
    return t ? (JSON.parse(t) as T) : cadangan;
  } catch {
    return cadangan;
  }
}
export function tulis(kunci: string, nilai: unknown) {
  try {
    if (nilai === null) localStorage.removeItem(kunci);
    else localStorage.setItem(kunci, JSON.stringify(nilai));
  } catch {
    // diabaikan: akun tetap jalan selama halaman terbuka
  }
}
export function bacaToken(): string | null {
  try {
    return localStorage.getItem(KUNCI_TOKEN);
  } catch {
    return null;
  }
}

// ---------- Pembantu hash (dipakai autentikasiApi) ----------
export const keHex = (buf: ArrayBuffer | Uint8Array) =>
  Array.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const dariHex = (hex: string) => new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)));

export async function hashSandi(sandi: string, saltHex: string): Promise<string> {
  const kunci = await crypto.subtle.importKey("raw", new TextEncoder().encode(sandi), "PBKDF2", false, ["deriveBits"]);
  const bit = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: dariHex(saltHex), iterations: PUTARAN },
    kunci,
    256
  );
  return keHex(bit);
}

// Bandingkan dua hash tanpa berhenti di huruf pertama yang beda
export function samaPersis(a: string, b: string) {
  if (a.length !== b.length) return false;
  let beda = 0;
  for (let i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return beda === 0;
}

export const rapikanEmail = (e: string) => e.trim().toLowerCase();

const HEADER_JSON: Record<string, string> = {
  "Content-Type": "application/json",
  "X-Tunnel-Skip-AntiPhishing-Page": "true",
};

// ---------- Context ----------
const AkunContext = createContext<IsiAkun | null>(null);

export function AkunProvider({ children }: { children: ReactNode }) {
  // Baca sesi terakhir dari localStorage supaya tidak langsung keluar saat refresh
  const [pengguna, setPengguna] = useState<Pengguna | null>(() => {
    return baca<Pengguna | null>(KUNCI_SESI, null);
  });

  // Saat website pertama dibuka / di-refresh: cek keaslian token ke GET /api/auth/saya
  useEffect(() => {
    const token = bacaToken();
    if (!token) return;

    fetch(`${API_URL}/api/auth/saya`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Tunnel-Skip-AntiPhishing-Page": "true",
      },
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as { success?: boolean; pengguna?: Pengguna };
        if (res.ok && json.success && json.pengguna) {
          const sesi: Pengguna = {
            id: json.pengguna.id,
            nama: json.pengguna.nama,
            email: json.pengguna.email,
            role: json.pengguna.role ?? "pembeli",
          };
          tulis(KUNCI_SESI, sesi);
          setPengguna(sesi);
        } else if (res.status === 401 || res.status === 403 || res.status === 404) {
          // Hanya keluar bila token benar-benar ditolak. 429 (terlalu banyak permintaan) atau 5xx tidak boleh memutus sesi.
          keluar();
        }
      })
      .catch(() => {
        // Jika backend sedang mati sementara, jangan langsung memaksa keluar
      });
  }, []);

  function simpanSesi(token: string, p: Pengguna) {
    try {
      localStorage.setItem(KUNCI_TOKEN, token);
    } catch {
      // diabaikan
    }
    const sesi: Pengguna = { id: p.id, nama: p.nama, email: p.email, role: p.role ?? "pembeli" };
    tulis(KUNCI_SESI, sesi);
    setPengguna(sesi);
  }

  // 1. DAFTAR -> POST /api/auth/daftar
  async function daftar({ nama, email, sandi }: { nama: string; email: string; sandi: string }) {
    try {
      const res = await fetch(`${API_URL}/api/auth/daftar`, {
        method: "POST",
        headers: HEADER_JSON,
        body: JSON.stringify({ nama, email, sandi }),
      });
      const json = (await res.json()) as { success?: boolean; pesan?: string; token?: string; pengguna?: Pengguna };

      if (!res.ok || !json.success || !json.token || !json.pengguna) {
        return json.pesan || "Gagal mendaftar akun.";
      }

      simpanSesi(json.token, json.pengguna);
      return null;
    } catch {
      return "Tidak bisa terhubung ke server Backend. Pastikan server menyala.";
    }
  }

  // 2. MASUK -> POST /api/auth/masuk
  async function masuk(email: string, sandi: string) {
    try {
      const res = await fetch(`${API_URL}/api/auth/masuk`, {
        method: "POST",
        headers: HEADER_JSON,
        body: JSON.stringify({ email, sandi }),
      });
      const json = (await res.json()) as { success?: boolean; pesan?: string; token?: string; pengguna?: Pengguna };

      if (!res.ok || !json.success || !json.token || !json.pengguna) {
        return json.pesan || "Email atau kata sandi salah.";
      }

      simpanSesi(json.token, json.pengguna);
      return null;
    } catch {
      return "Tidak bisa terhubung ke server Backend. Pastikan server menyala.";
    }
  }

  // 3. MASUK GOOGLE -> POST /api/auth/google (kirim token credential asli dari Google)
  async function masukGoogle(credential: string) {
    try {
      const res = await fetch(`${API_URL}/api/auth/google`, {
        method: "POST",
        headers: HEADER_JSON,
        body: JSON.stringify({ credential }),
      });
      const json = (await res.json()) as { success?: boolean; pesan?: string; token?: string; pengguna?: Pengguna };

      if (!res.ok || !json.success || !json.token || !json.pengguna) {
        return json.pesan || "Login Google gagal.";
      }

      simpanSesi(json.token, json.pengguna);
      return null;
    } catch {
      return "Tidak bisa terhubung ke server Backend. Pastikan server menyala.";
    }
  }

  // 4. KELUAR -> hapus token & sesi dari browser
  function keluar() {
    try {
      localStorage.removeItem(KUNCI_TOKEN);
    } catch {
      // diabaikan
    }
    tulis(KUNCI_SESI, null);
    kosongkanPesanan(); // data pesanan di memori ikut dibuang
    setPengguna(null);
  }

  return <AkunContext.Provider value={{ pengguna, daftar, masuk, masukGoogle, keluar }}>{children}</AkunContext.Provider>;
}

export function useAkun() {
  const isi = useContext(AkunContext);
  if (!isi) throw new Error("useAkun harus dipakai di dalam <AkunProvider>");
  return isi;
}
