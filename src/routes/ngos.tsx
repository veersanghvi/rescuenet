import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SPECIES } from "@/lib/rescue-data";
import { aiSearchNgos } from "@/lib/ai-search.functions";
import { MapPin, Phone, Mail, Globe, Search, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";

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
      { name: "description", content: "Find animal rescue NGOs by species, city, and distance. AI search when nothing local matches." },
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

function NGOs() {
  const { data } = useSuspenseQuery(ngosQuery);
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState<string>("all");
  const [origin, setOrigin] = useState<{lat:number;lng:number} | null>(null);
  const [radius, setRadius] = useState<number>(25);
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
    let list = data.filter(n => {
      if (species !== "all" && !n.species_support.includes(species)) return false;
      if (q && !`${n.name} ${n.city} ${n.description ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    if (origin) {
      list = list
        .map(n => ({
          ...n,
          _d: n.latitude != null && n.longitude != null
            ? haversineKm(origin, { lat: n.latitude, lng: n.longitude })
            : Infinity,
        }))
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-3xl md:text-4xl">NGO directory</h1>
      <p className="mt-1 text-sm text-muted-foreground">{filtered.length} organizations{origin ? ` within ${radius} km` : ""}</p>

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
          <MapPin className="mr-2 h-4 w-4" />{origin ? "Update" : "Use my location"}
        </Button>
      </div>

      {origin && (
        <div className="mt-4 rounded-lg border border-border bg-card p-4">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">Radius: {radius} km</Label>
          <Slider value={[radius]} onValueChange={v => setRadius(v[0])} min={5} max={500} step={5} className="mt-3" />
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {filtered.length === 0 && (
          <div className="md:col-span-2 rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
            <p className="text-muted-foreground">No NGOs match your filters here.</p>
            <Button onClick={runAi} className="mt-4 bg-secondary text-secondary-foreground">
              <Sparkles className="mr-2 h-4 w-4" />Ask AI to find one anywhere
            </Button>
          </div>
        )}
        {filtered.map((n) => (
          <div key={n.id} className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-display text-lg">{n.name}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{n.city}</div>
              </div>
              {"_d" in n && Number.isFinite((n as {_d?:number})._d) && (
                <Badge variant="outline">{(n as {_d:number})._d.toFixed(1)} km</Badge>
              )}
            </div>
            {n.description && <p className="mt-3 text-sm text-foreground/80">{n.description}</p>}
            <div className="mt-3 flex flex-wrap gap-1">
              {n.species_support.map(s => <Badge key={s} variant="outline" className="border-primary/30 text-primary">{s}</Badge>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              {n.phone && <a href={`tel:${n.phone}`} className="inline-flex items-center gap-1 text-primary hover:underline"><Phone className="h-3 w-3" />{n.phone}</a>}
              {n.email && <a href={`mailto:${n.email}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="h-3 w-3" />{n.email}</a>}
              {n.website && <a href={n.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><Globe className="h-3 w-3" />Website</a>}
            </div>
            {n.hours && <div className="mt-2 text-xs text-muted-foreground">Hours: {n.hours}</div>}
          </div>
        ))}
      </div>

      {filtered.length > 0 && (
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
          {aiQuery.data && (
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{aiQuery.data}</div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">AI-generated — verify phone numbers before calling.</p>
        </div>
      )}
    </div>
  );
}
