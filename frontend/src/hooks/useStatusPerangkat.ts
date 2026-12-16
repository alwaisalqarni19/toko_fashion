import { useEffect, useState } from "react";

/*
  useStatusPerangkat — membaca status jaringan (online/offline & kualitas koneksi)
  serta baterai perangkat secara real-time melalui Web API bawaan browser.
*/

interface BatteryManager extends EventTarget {
  readonly charging: boolean;
  readonly level: number;
}

interface NetworkInformation extends EventTarget {
  readonly effectiveType?: "slow-2g" | "2g" | "3g" | "4g";
  readonly downlink?: number;
  readonly rtt?: number;
}

interface NavigatorDenganStatus extends Navigator {
  getBattery?: () => Promise<BatteryManager>;
  connection?: NetworkInformation;
  mozConnection?: NetworkInformation;
  webkitConnection?: NetworkInformation;
}

export type StatusPerangkat = {
  barSinyal: 0 | 1 | 2 | 3 | 4;
  teksSinyal: string;
  persenBaterai: number | null;
  sedangMengisi: boolean;
};

type StatusSinyal = Pick<StatusPerangkat, "barSinyal" | "teksSinyal">;

function bacaSinyal(): StatusSinyal {
  if (typeof navigator === "undefined") {
    return { barSinyal: 4, teksSinyal: "Sinyal kuat" };
  }

  if (!navigator.onLine) {
    return { barSinyal: 0, teksSinyal: "Offline" };
  }

  const nav = navigator as NavigatorDenganStatus;
  const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;

  if (!conn) {
    return { barSinyal: 4, teksSinyal: "Online" };
  }

  if (conn.downlink === 0 && conn.rtt === 0) {
    return { barSinyal: 0, teksSinyal: "Offline" };
  }

  switch (conn.effectiveType) {
    case "slow-2g":
      return { barSinyal: 1, teksSinyal: "Sinyal lemah" };
    case "2g":
      return { barSinyal: 2, teksSinyal: "Sinyal kurang" };
    case "3g":
      return { barSinyal: 3, teksSinyal: "Sinyal cukup" };
    case "4g": {
      const lambat =
        (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 1.5) ||
        (typeof conn.rtt === "number" && conn.rtt > 300);
      return lambat
        ? { barSinyal: 3, teksSinyal: "Sinyal cukup" }
        : { barSinyal: 4, teksSinyal: "Sinyal kuat" };
    }
    default:
      return { barSinyal: 4, teksSinyal: "Online" };
  }
}

export function useStatusPerangkat(): StatusPerangkat {
  const [status, setStatus] = useState<StatusPerangkat>(() => ({
    ...bacaSinyal(),
    persenBaterai: null,
    sedangMengisi: false,
  }));

  // Pantau status jaringan secara real-time
  useEffect(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;

    const nav = navigator as NavigatorDenganStatus;
    const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;

    const perbaruiSinyal = () => {
      const sinyal = bacaSinyal();
      setStatus((prev) =>
        prev.barSinyal === sinyal.barSinyal && prev.teksSinyal === sinyal.teksSinyal
          ? prev
          : { ...prev, ...sinyal }
      );
    };

    perbaruiSinyal();
    window.addEventListener("online", perbaruiSinyal);
    window.addEventListener("offline", perbaruiSinyal);
    conn?.addEventListener?.("change", perbaruiSinyal);

    return () => {
      window.removeEventListener("online", perbaruiSinyal);
      window.removeEventListener("offline", perbaruiSinyal);
      conn?.removeEventListener?.("change", perbaruiSinyal);
    };
  }, []);

  // Pantau status baterai secara real-time (jika didukung browser)
  useEffect(() => {
    if (typeof navigator === "undefined") return;

    const nav = navigator as NavigatorDenganStatus;
    if (typeof nav.getBattery !== "function") return;

    let aktif = true;
    let baterai: BatteryManager | null = null;

    const perbaruiBaterai = () => {
      if (!aktif || !baterai) return;
      const persen = Math.round(Math.max(0, Math.min(1, baterai.level)) * 100);
      const mengisi = baterai.charging;
      setStatus((prev) =>
        prev.persenBaterai === persen && prev.sedangMengisi === mengisi
          ? prev
          : { ...prev, persenBaterai: persen, sedangMengisi: mengisi }
      );
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!aktif) return;
        baterai = bat;
        perbaruiBaterai();
        bat.addEventListener("levelchange", perbaruiBaterai);
        bat.addEventListener("chargingchange", perbaruiBaterai);
      })
      .catch(() => {
        // Browser menolak atau tidak mendukung API; tetap gunakan fallback baterai biasa
      });

    return () => {
      aktif = false;
      baterai?.removeEventListener("levelchange", perbaruiBaterai);
      baterai?.removeEventListener("chargingchange", perbaruiBaterai);
    };
  }, []);

  return status;
}
