import { API_URL } from "../data/katalog";

/*
  autentikasiApi — Pintu penghubung Frontend ke Backend untuk:
    1. kirimOtp(email)                    -> POST /api/auth/lupa-sandi
    2. verifikasiOtp(email, kode)         -> POST /api/auth/verifikasi-otp
    3. aturUlangSandi(email, token, baru) -> POST /api/auth/atur-ulang-sandi
    4. GOOGLE_CLIENT_ID                   -> dibaca oleh TombolGoogle di pages/Akun.tsx
*/

export const GOOGLE_CLIENT_ID: string = ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || "").trim();

// Aturan OTP (dipakai tampilan LupaSandi.tsx untuk teks dan hitung mundur)
export const PANJANG_OTP = 6;
export const BERLAKU_OTP_MENIT = 5;
export const JEDA_KIRIM_ULANG_DETIK = 60;

export type KotakSimulasi = { kode?: string; keterangan: string };
export type HasilKirim = { ok: true; kotakSimulasi?: KotakSimulasi } | { ok: false; pesan: string; sisaDetik?: number };
export type HasilVerifikasi = { ok: true; tokenReset: string } | { ok: false; pesan: string; hangus?: boolean };

const HEADER_JSON: Record<string, string> = {
  "Content-Type": "application/json",
  "X-Tunnel-Skip-AntiPhishing-Page": "true",
};

// ---------- Lupa kata sandi (tersambung ke Backend + Gmail nodemailer) ----------

/** Langkah 1: Minta kode OTP 6 digit dikirim ke Gmail user */
export async function kirimOtp(email: string): Promise<HasilKirim> {
  try {
    const res = await fetch(`${API_URL}/api/auth/lupa-sandi`, {
      method: "POST",
      headers: HEADER_JSON,
      body: JSON.stringify({ email }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      pesan?: string;
      sisaDetik?: number;
    };

    if (!res.ok || !json.success) {
      return {
        ok: false,
        pesan: json.pesan || "Gagal mengirim kode OTP.",
        sisaDetik: json.sisaDetik,
      };
    }

    // Tanpa kotakSimulasi -> tampilan kotak simulasi di LupaSandi.tsx otomatis tidak muncul
    return { ok: true };
  } catch {
    return { ok: false, pesan: "Tidak bisa terhubung ke server Backend. Pastikan server menyala." };
  }
}

/** Langkah 2: Periksa kode OTP 6 digit ke Backend -> dapat tokenReset sekali pakai */
export async function verifikasiOtp(email: string, kode: string): Promise<HasilVerifikasi> {
  try {
    const res = await fetch(`${API_URL}/api/auth/verifikasi-otp`, {
      method: "POST",
      headers: HEADER_JSON,
      body: JSON.stringify({ email, kode }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      pesan?: string;
      tokenReset?: string;
      hangus?: boolean;
    };

    if (!res.ok || !json.success || !json.tokenReset) {
      return {
        ok: false,
        pesan: json.pesan || "Kodenya belum cocok.",
        hangus: json.hangus,
      };
    }

    return { ok: true, tokenReset: json.tokenReset };
  } catch {
    return { ok: false, pesan: "Tidak bisa terhubung ke server Backend. Pastikan server menyala." };
  }
}

/** Langkah 3: Simpan kata sandi baru ke Backend. null = berhasil, teks = pesan salah. */
export async function aturUlangSandi(email: string, tokenReset: string, sandiBaru: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_URL}/api/auth/atur-ulang-sandi`, {
      method: "POST",
      headers: HEADER_JSON,
      body: JSON.stringify({ email, tokenReset, sandiBaru }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      pesan?: string;
    };

    if (!res.ok || !json.success) {
      return json.pesan || "Gagal menyimpan kata sandi baru.";
    }

    return null;
  } catch {
    return "Tidak bisa terhubung ke server Backend. Pastikan server menyala.";
  }
}
