import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { cariLokasi, reverseLokasi, urlGoogleMaps, type HasilCariLokasi } from "../../layanan/lokasiApi";
import "./PilihLokasiPeta.css";

/*
  PilihLokasiPeta — pilih titik antar: cari alamat, "Gunakan lokasi saya" (GPS), klik atau geser pin.
  Leaflet + OpenStreetMap (tanpa API key). Leaflet dimuat lazy lewat import() agar hanya diunduh di /checkout.
  Alamat teks ikut terisi lewat onPilih({ alamat }), tetapi tetap bisa diedit manual oleh form.
*/

type Props = {
  lat: number | null;
  lng: number | null;
  onPilih: (hasil: { lat: number; lng: number; alamat?: string }) => void;
};

type LeafletLib = typeof Leaflet;

const KOORDINAT_AWAL: [number, number] = [-8.5833, 116.1167]; // Mataram (sama dengan lokasi toko bawaan)

const IKON_PIN_SVG =
  '<svg viewBox="0 0 28 36" width="28" height="36" aria-hidden="true">' +
  '<path d="M14 0C6.27 0 0 6.27 0 14c0 9.6 14 22 14 22s14-12.4 14-22C28 6.27 21.73 0 14 0z" fill="#fc75b4" stroke="#474329" stroke-width="2"/>' +
  '<circle cx="14" cy="13" r="5" fill="#474329"/>' +
  "</svg>";

const bulat = (n: number) => Number(n.toFixed(6));

export default function PilihLokasiPeta({ lat, lng, onPilih }: Props) {
  const wadahRef = useRef<HTMLDivElement>(null);
  const petaRef = useRef<Leaflet.Map | null>(null);
  const penandaRef = useRef<Leaflet.Marker | null>(null);
  const leafletRef = useRef<LeafletLib | null>(null);
  const onPilihRef = useRef(onPilih);
  onPilihRef.current = onPilih;
  // Nomor permintaan terakhir: balasan nama jalan yang basi (titik sudah berpindah) diabaikan
  const nomorReverse = useRef(0);

  const [kueri, setKueri] = useState("");
  const [hasilCari, setHasilCari] = useState<HasilCariLokasi[]>([]);
  const [sedangCari, setSedangCari] = useState(false);
  const [sedangGps, setSedangGps] = useState(false);
  const [statusPeta, setStatusPeta] = useState("");

  async function tanganiTitikBaru(koorLat: number, koorLng: number) {
    const no = ++nomorReverse.current;
    const la = bulat(koorLat);
    const ln = bulat(koorLng);
    setStatusPeta("Mencari nama jalan…");
    onPilihRef.current({ lat: la, lng: ln });
    try {
      const res = await reverseLokasi(la, ln);
      if (no !== nomorReverse.current) return;
      setStatusPeta("");
      onPilihRef.current({ lat: la, lng: ln, alamat: res.alamat });
    } catch {
      if (no !== nomorReverse.current) return;
      setStatusPeta("Titik tersimpan. Lengkapi detail alamat (nomor rumah, RT/RW, patokan) di kolom alamat.");
    }
  }

  function taruhPin(L: LeafletLib, peta: Leaflet.Map, koorLat: number, koorLng: number, zoom = 16) {
    peta.setView([koorLat, koorLng], Math.max(zoom, peta.getZoom()));
    if (penandaRef.current) {
      penandaRef.current.setLatLng([koorLat, koorLng]);
      return;
    }
    const ikon = L.divIcon({ className: "peta-pilih__pin", html: IKON_PIN_SVG, iconSize: [28, 36], iconAnchor: [14, 36] });
    const m = L.marker([koorLat, koorLng], { draggable: true, icon: ikon }).addTo(peta);
    m.on("dragend", () => {
      const pos = m.getLatLng();
      void tanganiTitikBaru(pos.lat, pos.lng);
    });
    penandaRef.current = m;
  }

  // Buat peta sekali saat komponen tampil
  useEffect(() => {
    let batal = false;
    import("leaflet")
      .then((mod) => {
        const L = (mod.default ?? mod) as LeafletLib;
        if (batal || !wadahRef.current || petaRef.current) return;
        leafletRef.current = L;
        const ada = lat !== null && lng !== null;
        const peta = L.map(wadahRef.current, { center: ada ? [lat, lng] : KOORDINAT_AWAL, zoom: ada ? 16 : 12 });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
          maxZoom: 19,
        }).addTo(peta);
        peta.on("click", (e: Leaflet.LeafletMouseEvent) => {
          taruhPin(L, peta, e.latlng.lat, e.latlng.lng);
          void tanganiTitikBaru(e.latlng.lat, e.latlng.lng);
        });
        petaRef.current = peta;
        if (ada) taruhPin(L, peta, lat, lng, 16);
      })
      .catch(() => {
        if (!batal) setStatusPeta("Peta tidak bisa dimuat. Isi alamat manual saja; titik di peta boleh dilewati.");
      });
    return () => {
      batal = true;
      petaRef.current?.remove();
      petaRef.current = null;
      penandaRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronkan pin bila koordinat berubah dari luar (mis. memilih alamat tersimpan)
  useEffect(() => {
    if (lat === null || lng === null) return;
    if (!petaRef.current || !leafletRef.current) return;
    const p = penandaRef.current?.getLatLng();
    if (p && Math.abs(p.lat - lat) < 1e-7 && Math.abs(p.lng - lng) < 1e-7) return;
    taruhPin(leafletRef.current, petaRef.current, lat, lng, 16);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng]);

  async function jalankanCari() {
    const q = kueri.trim();
    if (q.length < 3) {
      setStatusPeta("Ketik minimal 3 huruf untuk mencari alamat.");
      return;
    }
    setSedangCari(true);
    setStatusPeta("");
    try {
      const daftar = await cariLokasi(q);
      setHasilCari(daftar);
      if (daftar.length === 0) setStatusPeta("Alamat tidak ditemukan. Coba kata kunci lain atau klik langsung di peta.");
    } catch (err) {
      setStatusPeta(err instanceof Error ? err.message : "Gagal mencari alamat.");
    } finally {
      setSedangCari(false);
    }
  }

  function pilihHasil(h: HasilCariLokasi) {
    nomorReverse.current++; // batalkan nama jalan dari titik sebelumnya
    setHasilCari([]);
    setKueri(h.nama);
    setStatusPeta("");
    if (petaRef.current && leafletRef.current) taruhPin(leafletRef.current, petaRef.current, h.lat, h.lng, 16);
    onPilih({ lat: bulat(h.lat), lng: bulat(h.lng), alamat: h.alamat });
  }

  function gunakanLokasiSaya() {
    if (!navigator.geolocation) {
      setStatusPeta("Browser kamu tidak mendukung GPS lokasi.");
      return;
    }
    setSedangGps(true);
    setStatusPeta("Mendeteksi lokasimu…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSedangGps(false);
        if (petaRef.current && leafletRef.current) taruhPin(leafletRef.current, petaRef.current, pos.coords.latitude, pos.coords.longitude, 17);
        void tanganiTitikBaru(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setSedangGps(false);
        setStatusPeta("Izin lokasi ditolak atau GPS tidak aktif. Klik langsung titik tujuan di peta.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="peta-pilih">
      <div className="peta-pilih__alat">
        <div className="peta-pilih__cari">
          <input
            type="search"
            value={kueri}
            onChange={(e) => setKueri(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // jangan ikut mengirim form Checkout
                void jalankanCari();
              }
            }}
            placeholder="Cari alamat tujuan (mis. Jl. Pejanggik, Mataram)…"
            aria-label="Cari alamat di peta"
          />
          <button type="button" className="tombol-garis" disabled={sedangCari} onClick={() => void jalankanCari()}>
            {sedangCari ? "…" : "Cari"}
          </button>
        </div>
        <button type="button" className="tombol-garis peta-pilih__gps" disabled={sedangGps} onClick={gunakanLokasiSaya}>
          {sedangGps ? "Mendeteksi…" : "Gunakan lokasi saya"}
        </button>
      </div>

      {hasilCari.length > 0 && (
        <ul className="peta-pilih__hasil" aria-label="Hasil pencarian alamat">
          {hasilCari.map((h, idx) => (
            <li key={`${h.lat}-${h.lng}-${idx}`}>
              <button type="button" onClick={() => pilihHasil(h)}>
                <strong>{h.nama}</strong>
                <small>{h.alamat}</small>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div ref={wadahRef} className="peta-pilih__kanvas" role="application" aria-label="Peta untuk memilih lokasi pengiriman. Klik atau geser pin." />

      <div className="peta-pilih__bawah">
        <span className="peta-pilih__ket" aria-live="polite">
          {statusPeta ||
            (lat !== null && lng !== null
              ? `Titik dipilih: ${lat.toFixed(5)}, ${lng.toFixed(5)} (geser pin untuk menyesuaikan)`
              : "Klik peta atau pakai tombol lokasi untuk menandai titik pengiriman.")}
        </span>
        {lat !== null && lng !== null && (
          <a href={urlGoogleMaps(lat, lng)} target="_blank" rel="noopener noreferrer" className="peta-pilih__tautan">
            Buka Maps ↗
          </a>
        )}
      </div>
    </div>
  );
}
