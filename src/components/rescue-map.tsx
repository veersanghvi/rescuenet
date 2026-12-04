import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const icon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function coloredIcon(color: string) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='40' viewBox='0 0 28 40'>
    <path d='M14 0C6.3 0 0 6.3 0 14c0 10 14 26 14 26s14-16 14-26C28 6.3 21.7 0 14 0z' fill='${color}' stroke='white' stroke-width='2'/>
    <circle cx='14' cy='14' r='5' fill='white'/>
  </svg>`;
  return L.divIcon({
    className: "",
    html: svg,
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -34],
  });
}

const STATUS_COLOR: Record<string, string> = {
  reported: "#E63946",
  assigned: "#F59E0B",
  in_progress: "#3B82F6",
  rescued: "#10B981",
  closed: "#64748B",
  cancelled: "#64748B",
};

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Recenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, Math.max(map.getZoom(), 14));
  }, [center, map]);
  return null;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 15 });
  }, [points, map]);
  return null;
}

export function RescueMap({
  value,
  onChange,
  height = 220,
}: {
  value: { lat: number; lng: number } | null;
  onChange: (c: { lat: number; lng: number }) => void;
  height?: number;
}) {
  const center: [number, number] = value ? [value.lat, value.lng] : [19.076, 72.8777];
  return (
    <div
      className="rounded-lg overflow-hidden border border-border relative z-0"
      style={{ height }}
    >
      <MapContainer center={center} zoom={13} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {value && <Recenter center={[value.lat, value.lng]} />}
        <ClickHandler onPick={(lat, lng) => onChange({ lat, lng })} />
        {value && <Marker position={[value.lat, value.lng]} icon={icon} />}
      </MapContainer>
    </div>
  );
}

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  status?: string;
  title: string;
  subtitle?: string;
  href?: string;
};

export function MultiMap({
  pins,
  height = 400,
  onPinClick,
}: {
  pins: MapPin[];
  height?: number;
  onPinClick?: (id: string) => void;
}) {
  const points = useMemo<[number, number][]>(() => pins.map((p) => [p.lat, p.lng]), [pins]);
  const center: [number, number] = points[0] ?? [19.076, 72.8777];
  return (
    <div
      className="rounded-lg overflow-hidden border border-border relative z-0"
      style={{ height }}
    >
      <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={points} />
        {pins.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={coloredIcon(p.status ? (STATUS_COLOR[p.status] ?? "#E63946") : "#2A9D8F")}
            eventHandlers={onPinClick ? { click: () => onPinClick(p.id) } : undefined}
          >
            <Popup>
              <div className="text-sm">
                <div className="font-semibold">{p.title}</div>
                {p.subtitle && <div className="text-xs text-muted-foreground">{p.subtitle}</div>}
                {p.href && (
                  <a
                    href={p.href}
                    className="text-xs font-semibold mt-1.5 inline-block text-[#e0271c] hover:underline"
                  >
                    {p.href.startsWith("tel:") ? "Call NGO →" : "Open details →"}
                  </a>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
