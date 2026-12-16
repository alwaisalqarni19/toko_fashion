import { panggil } from "./api";

/*
  chatbotApi — Asisten AISANCE. POST /api/chatbot: server meneruskan ke Gemini.
  Kunci Gemini ada di Backend (GEMINI_API_KEY), TIDAK pernah di front end.
*/
export type PesanBot = { dari: "user" | "bot"; teks: string };

export async function tanyaAsisten(pesan: string, riwayat: PesanBot[]): Promise<string> {
  const r = await panggil<{ jawaban: string }>("/api/chatbot", { method: "POST", body: { pesan, riwayat: riwayat.slice(-10) } });
  return r.jawaban;
}
