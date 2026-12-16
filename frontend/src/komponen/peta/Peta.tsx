import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import "./Peta.css";

/*
  Peta (Leaflet + OpenStreetMap, tanpa API key).
  - PetaToko:       lokasi toko di halaman Kontak (alamat & titik dari GET /api/pengaturan, diatur admin).
  - PetaPilihTitik: pembeli menandai titik antar di Checkout (klik peta / "Lokasiku"); dikirim sebagai lat & lng pesanan.
  Leaflet dimuat lazy (hanya saat peta dibuka) supaya halaman lain tetap ringan.
*/

export type Titik = { lat: number; lng: number };
export type LokasiToko = { nama: string; alamat: string; lat: number; lng: number };

const ATRIBUSI = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

// Penanda bulat pink (ikon bawaan Leaflet sering rusak di bundler, jadi dibuat sendiri)
function ikonPenanda(L: typeof import("leaflet")) {
  return L.divIcon({ className: "peta__penanda", html: "<span></span>", iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -26] });
}

export const urlGoogleMaps = (t: Titik) => `https://www.google.com/maps/search/?api=1&query=${t.lat},${t.lng}`;
export const urlPetunjuk = (t: Titik) => `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`;

type Dasar = { titik: Titik; zoom?: number; tinggi?: number; label: string };

function useLeaflet(
  { titik, zoom = 15 }: Dasar,
  pasang: (L: typeof import("leaflet"), peta: import("leaflet").Map, penanda: import("leaflet").Marker | null) => (() => void) | void,
  denganPenanda: boolean
) {
  const wadah = useRef<HTMLDivElement>(null);
  const [siap, setSiap] = useState(false);
  const [galat, setGalat] = useState(false);

  useEffect(() => {
    let batal = false;
    let bersihkan: (() => void) | void;
    let peta: import("leaflet").Map | undefined;
    import("leaflet")
      .then((mod) => {
        const L = (mod.default ?? mod) as typeof import("leaflet");
        if (batal || !wadah.current) return;
        peta = L.map(wadah.current, { scrollWheelZoom: false }).setView([titik.lat, titik.lng], zoom);
        L.tileLayer(TILE, { maxZoom: 19, attribution: ATRIBUSI }).addTo(peta);
        const penanda = denganPenanda ? L.marker([titik.lat, titik.lng], { icon: ikonPenanda(L) }).addTo(peta) : null;
        bersihkan = pasang(L, peta, penanda);
        setSiap(true);
      })
      .catch(() => !batal && setGalat(true));
    return () => {
      batal = true;
      if (bersihkan) bersihkan();
      peta?.remove();
    };
    // titik awal hanya dipakai saat peta dibuat; perubahan titik toko membuat ulang peta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titik.lat, titik.lng, zoom]);

  return { wadah, siap, galat };
}

/** Peta lokasi toko (tidak bisa diubah pengunjung). */
export function PetaToko({ lokasi }: { lokasi: LokasiToko }) {
  const { wadah, siap, galat } = useLeaflet({ titik: lokasi, label: lokasi.nama }, (_L, _peta, penanda) => {
    penanda?.bindPopup(`<strong>${esc(lokasi.nama)}</strong><br>${esc(lokasi.alamat)}`);
  }, true);
  return (
    <div className="peta">
      <div ref={wadah} className="peta__kanvas" role="region" aria-label={`Peta lokasi ${lokasi.nama}`} />
      {!siap && !galat && <p className="peta__status" role="status">Memuat peta…</p>}
      {galat && <p className="peta__status" role="alert">Peta tidak bisa dimuat. Pakai tautan di bawah, ya.</p>}
      <div className="peta__aksi">
        <a className="tombol-garis" href={urlGoogleMaps(lokasi)} target="_blank" rel="noopener noreferrer">Buka di Google Maps</a>
        <a className="tombol-pink" href={urlPetunjuk(lokasi)} target="_blank" rel="noopener noreferrer">Petunjuk arah</a>
      </div>
    </div>
  );
}

/** Peta untuk memilih titik antar: klik peta atau tombol "Lokasiku". */
export function PetaPilihTitik({ awal, nilai, onUbah }: { awal: Titik; nilai: Titik | null; onUbah: (t: Titik) => void }) {
  const [pesan, setPesan] = useState("");
  const ref = useRef<{ taruh: (t: Titik) => void } | null>(null);
  const { wadah, siap, galat } = useLeaflet({ titik: nilai ?? awal, zoom: nilai ? 16 : 13, label: "Titik antar" }, (L, peta, _p) => {
    let penanda: import("leaflet").Marker | null = nilai ? L.marker([nilai.lat, nilai.lng], { icon: ikonPenanda(L) }).addTo(peta) : null;
    const taruh = (t: Titik) => {
      if (penanda) penanda.setLatLng([t.lat, t.lng]);
      else penanda = L.marker([t.lat, t.lng], { icon: ikonPenanda(L) }).addTo(peta);
      peta.setView([t.lat, t.lng], Math.max(peta.getZoom(), 16));
      onUbah({ lat: Number(t.lat.toFixed(6)), lng: Number(t.lng.toFixed(6)) });
    };
    ref.current = { taruh };
    const klik = (e: import("leaflet").LeafletMouseEvent) => taruh({ lat: e.latlng.lat, lng: e.latlng.lng });
    peta.on("click", klik);
    return () => {
      peta.off("click", klik);
      ref.current = null;
    };
  }, false);

  function lokasiku() {
    setPesan("");
    if (!("geolocation" in navigator)) return setPesan("Browsermu tidak mendukung lokasi. Klik langsung di peta saja, ya.");
    navigator.geolocation.getCurrentPosition(
      (p) => ref.current?.taruh({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setPesan("Lokasi tidak bisa dibaca (izin ditolak?). Klik langsung di peta saja, ya."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="peta">
      <div ref={wadah} className="peta__kanvas peta__kanvas--pilih" role="application" aria-label="Peta untuk menandai titik antar. Klik untuk menaruh penanda." />
      {!siap && !galat && <p className="peta__status" role="status">Memuat peta…</p>}
      {galat && <p className="peta__status" role="alert">Peta tidak bisa dimuat. Titik antar boleh dilewati; alamat saja sudah cukup.</p>}
      <div className="peta__aksi">
        <button type="button" className="tombol-garis" onClick={lokasiku}>Pakai lokasiku</button>
        <span className="peta__info" aria-live="polite">{nilai ? `Titik: ${nilai.lat}, ${nilai.lng}` : "Klik peta untuk menandai titik antar."}</span>
      </div>
      {pesan && <p className="form__salah" role="alert">{pesan}</p>}
    </div>
  );
}

// Escape teks untuk isi popup (alamat berasal dari pengaturan admin)
function esc(t: string) {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
