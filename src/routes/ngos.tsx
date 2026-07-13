import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useState, useMemo, lazy, Suspense } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SPECIES } from "@/lib/rescue-data";
import { aiSearchNgos } from "@/lib/ai-search.functions";
import { MapPin, Phone, Mail, Globe, Search, Sparkles, Loader2, Navigation, ShieldCheck, List as ListIcon, Map as MapIcon } from "lucide-react";
import { toast } from "sonner";

const MultiMap = lazy(() => import("@/components/rescue-map").then(m => ({ default: m.MultiMap })));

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
      { title: "NGO directory — Rescuenet" },
      { name: "description", content: "Find animal rescue NGOs by species, distance, and status. Call or get directions in one tap." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(ngosQuery); },
  component: NGOs,
});

function haversineKm(a: {lat:number;lng:number}, b: {lat:number;lng:number}) {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const s = Math.sin(dLat/2)**2 + Math.cos(a.lat*Math.PI/180) * Math.cos(b.lat*Math.PI/180) * Math.sin(dLng/2)**2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Try to determine whether a free-text hours string covers "now"
function isOpenNow(hours: string | null | undefined): boolean | null {
  if (!hours) return null;
  const h = hours.toLowerCase();
  if (h.includes("24") && (h.includes("7") || h.includes("hour"))) return true;
  // "9am-6pm" style — best-effort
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
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState<string>("all");
  const [origin, setOrigin] = useState<{lat:number;lng:number} | null>(null);
  const [radius, setRadius] = useState<number>(25);
  const [view, setView] = useState<"list" | "map">("list");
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

  const filtered = useMemo(() => {
    let list: any[] = data.filter(n => {
      if (species !== "all" && !n.species_support.includes(species)) return false;
      if (q && !`${n.name} ${n.city} ${n.description ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    if (origin) {
      list = list
        .map(n => ({ ...n, _d: n.latitude != null && n.longitude != null ? haversineKm(origin, { lat: n.latitude, lng: n.longitude }) : Infinity }))
        .filter(n => n._d <= radius)
        .sort((a, b) => a._d - b._d);
    }
    return list;
  }, [data, q, species, origin, radius]);

  const getLocation = () => {
    if (!navigator.geolocation) return toast.error("Geolocation not supported");
    navigator.geolocation.getCurrentPosition(
      pos => setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast.error("Couldn't get your location"),
    );
  };

  const runAi = () => {
    if (q.trim().length < 3) return toast.error("Type a longer search first");
    setAiOpen(true);
    aiQuery.refetch();
  };

  const pins = filtered
    .filter(n => n.latitude != null && n.longitude != null)
    .map(n => ({
      id: n.id,
      lat: n.latitude,
      lng: n.longitude,
      title: n.name,
      subtitle: `${n.city}${n._d != null && Number.isFinite(n._d) ? ` · ${n._d.toFixed(1)} km` : ""}`,
      href: n.phone ? `tel:${n.phone}` : undefined,
    }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">NGO directory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered.length} organizations{origin ? ` within ${radius} km` : ""}
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border overflow-hidden">
          <button onClick={() => setView("list")}
            className={`px-3 py-1.5 text-xs inline-flex items-center gap-1 ${view === "list" ? "bg-secondary text-secondary-foreground" : "bg-transparent text-muted-foreground hover:bg-muted"}`}>
            <ListIcon className="h-3 w-3" /> List
          </button>
          <button onClick={() => setView("map")}
            className={`px-3 py-1.5 text-xs inline-flex items-center gap-1 ${view === "map" ? "bg-secondary text-secondary-foreground" : "bg-transparent text-muted-foreground hover:bg-muted"}`}>
            <MapIcon className="h-3 w-3" /> Map
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr,180px,auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, city, keyword" className="pl-9" />
        </div>
        <Select value={species} onValueChange={setSpecies}>
          <SelectTrigger><SelectValue placeholder="Species" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All species</SelectItem>
            {SPECIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={getLocation}>
          <MapPin className="mr-2 h-4 w-4" />{origin ? "Update location" : "Use my location"}
        </Button>
      </div>

      {origin && (
        <div className="mt-4">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Radius: {radius} km</Label>
          <Slider value={[radius]} onValueChange={v => setRadius(v[0])} min={5} max={500} step={5} className="mt-3" />
        </div>
      )}

      {view === "map" ? (
        <div className="mt-6">
          {pins.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No NGOs to plot with the current filter.
            </div>
          ) : (
            <Suspense fallback={<div className="h-[500px] rounded-lg bg-muted animate-pulse" />}>
              <MultiMap pins={pins} height={500} />
            </Suspense>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.length === 0 && (
            <div className="md:col-span-2 rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
              <p className="text-muted-foreground">No NGOs match your filters here.</p>
              <Button onClick={runAi} className="mt-4 bg-secondary text-secondary-foreground">
                <Sparkles className="mr-2 h-4 w-4" />Ask AI to find one anywhere
              </Button>
            </div>
          )}
          {filtered.map((n: any) => {
            const open = isOpenNow(n.hours);
            return (
              <div key={n.id} className="rounded-xl border border-border bg-card p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-display text-lg flex items-center gap-2 flex-wrap">
                      {n.name}
                      {n.verified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2A9D8F] bg-[#E9F6F4] px-1.5 py-0.5 rounded">
                          <ShieldCheck className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{n.city}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {"_d" in n && Number.isFinite(n._d) && <Badge variant="outline">{n._d.toFixed(1)} km</Badge>}
                    {open === true && <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100">Open now</Badge>}
                    {open === false && <Badge variant="outline" className="text-slate-500">Closed</Badge>}
                  </div>
                </div>
                {n.description && <p className="mt-3 text-sm text-foreground/80">{n.description}</p>}
                <div className="mt-3 flex flex-wrap gap-1">
                  {n.species_support.map((s: string) => <Badge key={s} variant="outline" className="border-primary/30 text-primary">{s}</Badge>)}
                </div>
                {n.hours && <div className="mt-2 text-xs text-muted-foreground">Hours: {n.hours}</div>}
                {n.email && <a href={`mailto:${n.email}`} className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"><Mail className="h-3 w-3" />{n.email}</a>}
                {n.website && <a href={n.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"><Globe className="h-3 w-3" />Website</a>}

                <div className="mt-4 flex gap-2 mt-auto">
                  {n.phone ? (
                    <Button asChild className="flex-1 bg-primary text-primary-foreground shadow-urgent h-10">
                      <a href={`tel:${n.phone}`}><Phone className="mr-2 h-4 w-4" />Call now</a>
                    </Button>
                  ) : (
                    <Button disabled className="flex-1 h-10">No phone listed</Button>
                  )}
                  {n.latitude != null && n.longitude != null && (
                    <Button asChild variant="outline" className="h-10">
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`} target="_blank" rel="noopener noreferrer" title="Directions">
                        <Navigation className="h-4 w-4" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === "list" && filtered.length > 0 && (
        <div className="mt-8 rounded-xl border border-dashed border-secondary/40 bg-secondary/5 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4 text-secondary" />Can't find the right NGO?</div>
            <p className="text-sm text-muted-foreground">Ask AI to search wider — vets, wildlife rescuers, municipal helplines.</p>
          </div>
          <Button variant="outline" onClick={runAi}>
            <Sparkles className="mr-2 h-4 w-4" />AI search
          </Button>
        </div>
      )}

      {aiOpen && (
        <div className="mt-6 rounded-xl border border-secondary/40 bg-card p-5">
          <div className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-secondary" />AI suggestions</div>
          {aiQuery.isFetching && <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Searching…</div>}
          {aiQuery.error && <div className="mt-3 text-sm text-destructive">AI search failed. Try again in a moment.</div>}
          {aiQuery.data && <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{aiQuery.data}</div>}
          <p className="mt-3 text-xs text-muted-foreground">AI-generated — verify phone numbers before calling.</p>
        </div>
      )}
    </div>
  );
}
