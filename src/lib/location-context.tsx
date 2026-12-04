import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Loc = { lat: number; lng: number; label: string | null };
type Status = "idle" | "loading" | "granted" | "denied" | "unavailable";

type Ctx = {
  loc: Loc | null;
  status: Status;
  request: () => void;
  clear: () => void;
  setManual: (loc: Loc) => void;
};

const LocationCtx = createContext<Ctx>({
  loc: null,
  status: "idle",
  request: () => {},
  clear: () => {},
  setManual: () => {},
});

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=10&addressdetails=1`,
      { headers: { "Accept-Language": "en" } },
    );
    const j = await r.json();
    const a = j?.address ?? {};
    return a.city || a.town || a.village || a.suburb || a.state_district || a.state || null;
  } catch {
    return null;
  }
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState<Loc | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  const performRequest = useCallback((silent = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return;
    }
    if (!silent) setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const label = await reverseGeocode(p.coords.latitude, p.coords.longitude);
        const next: Loc = { lat: p.coords.latitude, lng: p.coords.longitude, label };
        setLoc(next);
        setStatus("granted");
        try {
          localStorage.setItem("loc", JSON.stringify(next));
        } catch {
          // ignore storage quota / private mode errors
        }
      },
      () => {
        if (!silent) setStatus("denied");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }, []);

  // Hydrate from cache + attempt silent re-fetch if permission already granted
  useEffect(() => {
    try {
      const saved = localStorage.getItem("loc");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.lat === "number" && typeof parsed?.lng === "number") {
          setLoc(parsed);
          setStatus("granted");
        }
      }
    } catch {
      // ignore storage read errors
    }
    // If browser remembers "granted", silently refresh in background
    const perms =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { permissions?: Permissions }).permissions
        : undefined;
    if (perms?.query) {
      perms
        .query({ name: "geolocation" as PermissionName })
        .then((res) => {
          if (res.state === "granted") performRequest(true);
        })
        .catch(() => {
          // ignore permissions API errors
        });
    }
  }, [performRequest]);

  const request = useCallback(() => performRequest(false), [performRequest]);

  const clear = useCallback(() => {
    setLoc(null);
    setStatus("idle");
    try {
      localStorage.removeItem("loc");
    } catch {
      // ignore storage errors
    }
  }, []);

  const setManual = useCallback((next: Loc) => {
    setLoc(next);
    setStatus("granted");
    try {
      localStorage.setItem("loc", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <LocationCtx.Provider value={{ loc, status, request, clear, setManual }}>
      {children}
    </LocationCtx.Provider>
  );
}

export const useLocation = () => useContext(LocationCtx);

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
