import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useState, useMemo, lazy, Suspense, useEffect } from "react";
import { SPECIES } from "@/lib/rescue-data";
import { aiSearchNgos } from "@/lib/ai-search.functions";
import { MapPin, Phone, Globe, Search, Sparkles, Loader2, Navigation, ShieldCheck, List as ListIcon, Map as MapIcon, X } from "lucide-react";
import { toast } from "sonner";
import { useLocation, haversineKm } from "@/lib/location-context";
import { usePersistedState } from "@/lib/use-persisted-state";

const MultiMap = lazy(() => import("@/components/rescue-map").then((m) => ({ default: m.MultiMap })));

const ngosQuery = queryOptions({
  queryKey: ["ngos"],
  queryFn: async () => {
    const { data, error } = await supabase.from("ngos").select("*").order("name");
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/ngos")({
  head: () => ({
    meta: [
      { title: "NGO directory — rescuenear.me" },
      { name: "description", content: "Find animal-rescue NGOs by species, distance, and status. Call or get directions in one tap." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(ngosQuery); },
  component: NGOs,
});

function isOpenNow(hours: string | null | undefined): boolean | null {
  if (!hours) return null;
  const h = hours.toLowerCase();
  if (h.includes("24") && (h.includes("7") || h.includes("hour"))) return true;
  const m = h.match(/(\d{1,2})\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})\s*(am|pm)?/i);
  if (!m) return null;
  const to24 = (n: string, mer: string | undefined) => {
    let x = parseInt(n, 10);
    if (mer === "pm" && x < 12) x += 12;
    if (mer === "am" && x === 12) x = 0;
    return x;
  };
  const start = to24(m[1], m[2]);
  const end = to24(m[3], m[4] ?? m[2]);
  const now = new Date().getHours();
  if (end > start) return now >= start && now < end;
  return now >= start || now < end;
}

function NGOs() {
  const { data } = useSuspenseQuery(ngosQuery);
  const { loc, request, status: locStatus } = useLocation();
  const [q, setQ] = usePersistedState<string>("ngos.q", "");
  const [species, setSpecies] = usePersistedState<string>("ngos.species", "all");
  const [radius, setRadius] = usePersistedState<number>("ngos.radius", 25);
  const [useLoc, setUseLoc] = usePersistedState<boolean>("ngos.useLoc", true);
  const [view, setView] = usePersistedState<"list" | "map">("ngos.view", "list");
  const aiSearch = useServerFn(aiSearchNgos);
  const [aiOpen, setAiOpen] = useState(false);
  const aiQuery = useQuery({
    queryKey: ["ai-ngo-search", q, species],
    queryFn: async () => {
      const res = await aiSearch({ data: { query: `${species !== "all" ? species + " — " : ""}${q}` } });
      return res.answer;
    },
    enabled: false,
  });

  // If user hasn't set location yet, gently prompt them once on mount
  useEffect(() => {
    if (!loc && locStatus === "idle") request();
  }, [loc, locStatus, request]);

  const origin = useLoc && loc ? { lat: loc.lat, lng: loc.lng } : null;

  const filtered = useMemo(() => {
    let list: any[] = data.filter((n) => {
      if (species !== "all" && !n.species_support.includes(species)) return false;
      if (q && !`${n.name} ${n.city} ${n.description ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    if (origin) {
      list = list
        .map((n) => ({
          ...n,
          _d: n.latitude != null && n.longitude != null ? haversineKm(origin, { lat: n.latitude, lng: n.longitude }) : Infinity,
        }))
        .filter((n) => n._d <= radius)
        .sort((a, b) => a._d - b._d);
    }
    return list;
  }, [data, q, species, origin, radius]);

  const runAi = () => {
    if (q.trim().length < 3) return toast.error("Type a longer search first");
    setAiOpen(true);
    aiQuery.refetch();
  };

  const pins = filtered
    .filter((n) => n.latitude != null && n.longitude != null)
    .map((n) => ({
      id: n.id,
      lat: n.latitude,
      lng: n.longitude,
      title: n.name,
      subtitle: `${n.city}${n._d != null && Number.isFinite(n._d) ? ` · ${n._d.toFixed(1)} km` : ""}`,
      href: n.phone ? `tel:${n.phone}` : undefined,
    }));

  return (
    <div>
      {/* Header */}
      <div className="border-t-4 border-foreground pt-3">
        <div className="eyebrow">Section A · The Directory</div>
        <div className="flex flex-wrap items-end justify-between gap-3 mt-1">
          <h1 className="font-serif text-4xl md:text-6xl">NGOs</h1>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {filtered.length} organizations{origin ? ` · within ${radius} km` : ""}
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="border-y border-foreground mt-4 py-3 grid gap-3 md:grid-cols-[1fr_180px_auto_auto]">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, city, keyword"
            className="w-full bg-transparent border border-foreground/40 focus:border-foreground pl-8 pr-2 py-2 font-mono text-sm outline-none"
          />
        </div>
        <select
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          className="bg-transparent border border-foreground/40 focus:border-foreground px-2 py-2 font-mono text-xs uppercase tracking-widest outline-none"
        >
          <option value="all">All species</option>
          {SPECIES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button
          onClick={() => (loc ? setUseLoc((v) => !v) : request())}
          className={`inline-flex items-center gap-2 px-3 py-2 border font-mono text-[11px] uppercase tracking-widest transition-colors ${
            origin ? "bg-[color:var(--color-primary)] text-white border-[color:var(--color-primary)]" : "border-foreground/40 hover:border-foreground"
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          {origin ? `Near ${loc?.label ?? "you"}` : loc ? "Use my location" : "Enable location"}
        </button>
        <div className="inline-flex border border-foreground/40">
          <button onClick={() => setView("list")} className={`px-3 py-2 font-mono text-[11px] uppercase tracking-widest inline-flex items-center gap-1 ${view === "list" ? "bg-foreground text-background" : ""}`}>
            <ListIcon className="h-3 w-3" /> List
          </button>
          <button onClick={() => setView("map")} className={`px-3 py-2 font-mono text-[11px] uppercase tracking-widest inline-flex items-center gap-1 border-l border-foreground/40 ${view === "map" ? "bg-foreground text-background" : ""}`}>
            <MapIcon className="h-3 w-3" /> Map
          </button>
        </div>
      </div>

      {origin && (
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Radius · {radius} km</label>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">from {loc?.label ?? "your position"}</span>
          </div>
          <input
            type="range"
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            min={5}
            max={500}
            step={5}
            className="mt-2 w-full"
          />
        </div>
      )}

      {view === "map" ? (
        <div className="mt-6">
          {pins.length === 0 ? (
            <div className="border border-dashed border-foreground/50 p-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
              No NGOs to plot with the current filter.
            </div>
          ) : (
            <Suspense fallback={<div className="h-[500px] border border-foreground bg-muted animate-pulse" />}>
              <MultiMap pins={pins} height={520} />
            </Suspense>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.length === 0 && (
            <div className="md:col-span-2 border border-dashed border-foreground/50 p-8 text-center">
              <p className="text-muted-foreground font-serif italic text-lg">No NGOs match your filters here.</p>
              <button onClick={runAi} className="mt-4 inline-flex items-center gap-2 bg-foreground text-background px-4 py-2 font-mono text-xs uppercase tracking-widest">
                <Sparkles className="h-3.5 w-3.5" /> Ask AI to find one anywhere
              </button>
            </div>
          )}
          {filtered.map((n: any, i: number) => {
            const open = isOpenNow(n.hours);
            return (
              <article key={n.id} className="border border-foreground bg-card p-5 flex flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex items-center gap-1.5">
                    {"_d" in n && Number.isFinite(n._d) && (
                      <span className="font-mono text-[10px] uppercase tracking-widest bg-foreground text-background px-1.5 py-0.5">
                        {n._d.toFixed(1)} km
                      </span>
                    )}
                    {open === true && <span className="font-mono text-[10px] uppercase tracking-widest border border-[color:var(--color-success)] text-[color:var(--color-success)] px-1.5 py-0.5">Open</span>}
                    {open === false && <span className="font-mono text-[10px] uppercase tracking-widest border border-foreground/30 text-muted-foreground px-1.5 py-0.5">Closed</span>}
                  </div>
                </div>
                <h3 className="font-serif text-2xl mt-2 leading-tight flex items-baseline gap-2 flex-wrap">
                  {n.name}
                  {n.verified && (
                    <span className="font-mono text-[9px] uppercase tracking-widest text-[color:var(--color-primary)] inline-flex items-center gap-0.5">
                      <ShieldCheck className="h-3 w-3" /> Verified
                    </span>
                  )}
                </h3>
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {n.city}
                </div>
                {n.description && <p className="mt-3 text-sm">{n.description}</p>}
                <div className="mt-3 flex flex-wrap gap-1">
                  {n.species_support.map((s: string) => (
                    <span key={s} className="font-mono text-[10px] uppercase tracking-widest border border-foreground/40 px-1.5 py-0.5">{s}</span>
                  ))}
                </div>
                {n.hours && <div className="mt-2 font-mono text-[11px] text-muted-foreground">Hours · {n.hours}</div>}
                {n.website && (
                  <a href={n.website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground">
                    <Globe className="h-3 w-3" /> Website
                  </a>
                )}
                <div className="mt-4 flex gap-2 mt-auto pt-3">
                  {n.phone ? (
                    <a href={`tel:${n.phone}`} className="flex-1 inline-flex items-center justify-center gap-2 bg-[color:var(--color-primary)] text-white px-3 py-2.5 font-mono text-xs uppercase tracking-widest hover:opacity-90">
                      <Phone className="h-3.5 w-3.5" /> Call {n.phone}
                    </a>
                  ) : (
                    <span className="flex-1 text-center border border-foreground/30 px-3 py-2.5 font-mono text-xs uppercase tracking-widest text-muted-foreground">No phone</span>
                  )}
                  {n.latitude != null && n.longitude != null && (
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`} target="_blank" rel="noopener noreferrer" className="border border-foreground px-3 py-2.5 hover:bg-foreground hover:text-background" title="Directions">
                      <Navigation className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {view === "list" && filtered.length > 0 && (
        <div className="mt-8 border border-dashed border-foreground/40 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-serif text-xl flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[color:var(--color-primary)]" /> Can't find the right NGO?
            </div>
            <p className="text-sm text-muted-foreground">Ask AI to search wider — vets, wildlife rescuers, municipal helplines.</p>
          </div>
          <button onClick={runAi} className="inline-flex items-center gap-2 border border-foreground px-4 py-2 font-mono text-xs uppercase tracking-widest hover:bg-foreground hover:text-background">
            <Sparkles className="h-3.5 w-3.5" /> AI search
          </button>
        </div>
      )}

      {aiOpen && (
        <div className="mt-6 border border-foreground bg-card p-5 relative">
          <button onClick={() => setAiOpen(false)} className="absolute top-2 right-2 p-1 opacity-60 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
          <div className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="h-4 w-4 text-[color:var(--color-primary)]" /> AI suggestions
          </div>
          {aiQuery.isFetching && (
            <div className="mt-3 flex items-center gap-2 font-mono text-xs text-muted-foreground uppercase tracking-widest">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching…
            </div>
          )}
          {aiQuery.error && <div className="mt-3 text-sm text-[color:var(--color-primary)]">AI search failed. Try again.</div>}
          {aiQuery.data && <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{aiQuery.data}</div>}
          <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">AI-generated · verify phone numbers before calling.</p>
        </div>
      )}
    </div>
  );
}
