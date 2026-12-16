import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Baca .env (jika kosong, otomatis mengarah ke Backend lokal http://localhost:3000)
  const env = loadEnv(mode, ".", "");
  const targetBackend = (env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
  console.log("[Vite Proxy] Mengarahkan /api ke ->", targetBackend);

  return {
    plugins: [react()],
    // Hanya pindai index.html utama, supaya file di folder referensi/ diabaikan.
    optimizeDeps: { entries: ["index.html"] },
    server: {
      proxy: {
        "/api": {
          target: targetBackend,
          changeOrigin: true,
          secure: false,
          headers: {
            "X-Tunnel-Skip-AntiPhishing-Page": "true",
          },
        },
      },
    },
  };
});
