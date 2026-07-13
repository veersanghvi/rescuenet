import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, Navigation, MapPin, Phone, LifeBuoy, HeartHandshake, Siren } from "lucide-react";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ANIMAL_TYPES = [
  { id: "Dog", label: "Dogs" },
  { id: "Cat", label: "Cats" },
  { id: "Bird", label: "Birds" },
  { id: "Wildlife", label: "Wildlife" },
];

type Ngo = {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  species_support: string[] | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_km?: number | null;
};

const ngosQuery = queryOptions({
  queryKey: ["home-ngos"],
  queryFn: async () => {
    const { data } = await supabase
      .from("ngos")
      .select("id, name, city, address, species_support, phone, latitude, longitude")
      .limit(60);
    return (data ?? []) as Ngo[];
  },
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "rescuenear.me | Find animal rescue help nearby" },
      { name: "description", content: "Verified rescue organizations near you. Report injured animals, track cases, and reunite lost pets." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(ngosQuery); },
  component: Home,
});

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function Home() {
  const { data: allNgos } = useSuspenseQuery(ngosQuery);
  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [searchRadius, setSearchRadius] = useState(50);
  const [locating, setLocating] = useState(false);

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [query]);

  let ngos = allNgos.map(n => ({ ...n })) as Ngo[];
  if (debounced) {
    ngos = ngos.filter(n =>
      (n.name?.toLowerCase().includes(debounced)) ||
      (n.city?.toLowerCase().includes(debounced)) ||
      (n.address?.toLowerCase().includes(debounced))
    );
  }
  if (selectedType) {
    ngos = ngos.filter(n => n.species_support?.some((s: string) => s.toLowerCase().includes(selectedType.toLowerCase())));
  }
  if (location) {
    ngos = ngos
      .map(n => {
        if (n.latitude != null && n.longitude != null) {
          return { ...n, distance_km: haversine(location, { lat: n.latitude, lng: n.longitude }) };
        }
        return { ...n, distance_km: null };
      })
      .filter(n => n.distance_km == null || n.distance_km <= searchRadius)
      .sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity));
  }

  const getLocation = () => {
    if (!navigator.geolocation) return toast.error("Geolocation not supported");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        toast.success("Location detected");
      },
      () => { setLocating(false); toast.error("Could not get location"); }
    );
  };

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6 pb-16">
      <section className="pt-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
          Find animal rescue help nearby
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-sm sm:text-base">
          {allNgos.length > 0 ? `${allNgos.length} verified` : "Verified"} rescue organizations near you
        </p>
      </section>

      <section className="grid sm:grid-cols-3 gap-3">
        <Link
          to="/report"
          className="bg-[#E63946] hover:bg-[#D62F3D] text-white rounded-lg p-4 transition-colors flex flex-col gap-1"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Siren className="w-4 h-4" /> Report a rescue
          </div>
          <p className="text-xs text-white/90">Takes under a minute — you'll get a private tracking code.</p>
        </Link>
        <Link
          to="/first-aid"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="flex items-center gap-2 text-slate-900 dark:text-white text-sm font-semibold">
            <LifeBuoy className="w-4 h-4 text-[#2A9D8F]" /> What to do until help arrives
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Immediate steps to keep you and the animal safe.</p>
        </Link>
        <Link
          to="/lost-found"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="flex items-center gap-2 text-slate-900 dark:text-white text-sm font-semibold">
            <HeartHandshake className="w-4 h-4 text-[#2A9D8F]" /> Lost &amp; found board
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Post sightings and reunite animals faster.</p>
        </Link>
      </section>

      <section className="flex flex-col gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by name, city, or area…"
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2A9D8F]/25 focus:border-[#2A9D8F]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={getLocation}
            disabled={locating}
            className={`flex items-center gap-1.5 text-xs font-medium border px-3 py-2 rounded-lg transition-all disabled:opacity-50 ${
              location
                ? "bg-[#E9F6F4] border-[#2A9D8F]/40 text-[#2A9D8F]"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            {locating ? "Locating…" : location ? "Near me" : "Use location"}
          </button>
          {location && (
            <div className="flex items-center gap-2 flex-1 min-w-[140px]">
              <input type="range" min={5} max={100} value={searchRadius} onChange={e => setSearchRadius(Number(e.target.value))} className="flex-1 h-1" />
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium w-12 text-right">{searchRadius} km</span>
            </div>
          )}
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {ANIMAL_TYPES.map(t => {
            const active = selectedType === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSelectedType(active ? null : t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? "bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {ngos.length} result{ngos.length !== 1 ? "s" : ""}
        </p>

        {ngos.length === 0 ? (
          <div className="text-center py-16 flex flex-col items-center gap-3">
            <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center">
              <Search className="w-5 h-5 text-slate-400 dark:text-slate-500" />
            </div>
            <div>
              <p className="text-slate-600 dark:text-slate-300 font-medium text-sm">No organizations found</p>
              <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">Try a different search or broaden the radius</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ngos.map((ngo, index) => (
              <motion.div
                key={ngo.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.02, 0.2) }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ngo.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{[ngo.address, ngo.city].filter(Boolean).join(", ") || "—"}</span>
                    </p>
                  </div>
                  {typeof ngo.distance_km === "number" && (
                    <span className="text-[10px] font-semibold text-[#2A9D8F] bg-[#E9F6F4] px-2 py-0.5 rounded shrink-0">
                      {ngo.distance_km.toFixed(1)} km
                    </span>
                  )}
                </div>
                {ngo.species_support && ngo.species_support.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {ngo.species_support.slice(0, 4).map((s: string) => (
                      <span key={s} className="text-[10px] uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                {ngo.phone ? (
                  <a href={`tel:${ngo.phone}`} className="flex items-center justify-center gap-1.5 bg-[#2A9D8F] hover:bg-[#24877B] text-white text-xs font-medium py-2 rounded-lg transition-colors">
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                ) : (
                  <div className="text-[11px] text-slate-400 text-center py-2">No phone listed</div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </motion.div>
  );
}
