import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight, Phone, Search, Siren, Navigation, MapPin, ShieldCheck, Radio, Activity } from "lucide-react";
import { useLocation, haversineKm } from "@/lib/location-context";

type Ngo = {
  id: string;
  name: string;
  city: string;
  phone: string | null;
  website: string | null;
  species_support: string[];
  verified: boolean;
  latitude: number | null;
  longitude: number | null;
};

type LiveCase = {
  id: string;
  species: string;
  location_text: string;
  status: string;
  created_at: string;
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "rescuenear.me — India's animal rescue network" },
      { name: "description", content: "Verified animal-rescue NGOs across India. Report an injured animal in under a minute — location-aware, always on." },
    ],
  }),
  component: Home,
});

function useCounters() {
  const [c, setC] = useState({ ngos: 0, cases: 0, rescued: 0, active: 0, today: 0, cities: 0, species: 0 });
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const [ngos, cases, rescued, active, today, cityRows, speciesRows] = await Promise.all([
        supabase.from("ngos").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["rescued", "closed"]),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["reported", "assigned", "in_progress"]),
        supabase.from("cases").select("*", { count: "exact", head: true }).gte("created_at", startOfDay.toISOString()),
        supabase.from("ngos").select("city"),
        supabase.from("ngos").select("species_support"),
      ]);
      if (cancelled) return;
      const cities = new Set((cityRows.data ?? []).map((r: any) => (r.city ?? "").trim()).filter(Boolean));
      const species = new Set<string>();
      (speciesRows.data ?? []).forEach((r: any) => (r.species_support ?? []).forEach((s: string) => species.add(s)));
      setC({
        ngos: ngos.count ?? 0,
        cases: cases.count ?? 0,
        rescued: rescued.count ?? 0,
        active: active.count ?? 0,
        today: today.count ?? 0,
        cities: cities.size,
        species: species.size,
      });
    }
    load();
    const t = setInterval(load, 20_000);
    return () => { cancelled = true; clearInterval(t); };
  }, []);
  return c;
}

function useDirectory() {
  const [ngos, setNgos] = useState<Ngo[]>([]);
  useEffect(() => {
    supabase
      .from("ngos")
      .select("id,name,city,phone,website,species_support,verified,latitude,longitude")
      .order("verified", { ascending: false })
      .order("city")
      .then(({ data }) => setNgos((data ?? []) as Ngo[]));
  }, []);
  return ngos;
}

function useLiveCases() {
  const [cases, setCases] = useState<LiveCase[]>([]);
  useEffect(() => {
    let mounted = true;
    supabase
      .from("cases")
      .select("id, species, location_text, status, created_at")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => { if (mounted && data) setCases(data as LiveCase[]); });
    const ch = supabase
      .channel("home-cases-mo")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (p) => {
        setCases((prev) => {
          if (p.eventType === "INSERT") return [p.new as LiveCase, ...prev].slice(0, 8);
          if (p.eventType === "UPDATE") return prev.map((c) => c.id === (p.new as LiveCase).id ? (p.new as LiveCase) : c);
          return prev;
        });
      })
      .subscribe();
    return () => { mounted = false; supabase.removeChannel(ch); };
  }, []);
  return cases;
}

function CountUp({ value, className }: { value: number; className?: string }) {
  const [d, setD] = useState(0);
  useEffect(() => {
    const start = d, delta = value - start;
    if (delta === 0) return;
    const t0 = performance.now(), dur = 900;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setD(Math.round(start + delta * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className={`tabular-nums ${className ?? ""}`}>{d.toLocaleString("en-IN")}</span>;
}

function statusColor(s: string) {
  if (s === "rescued" || s === "closed") return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
  if (s === "in_progress" || s === "assigned") return "text-amber-400 bg-amber-400/10 border-amber-400/20";
  return "text-primary bg-primary/10 border-primary/20";
}

function Home() {
  const stats = useCounters();
  const directory = useDirectory();
  const live = useLiveCases();
  const { loc, request, status } = useLocation();
  const [q, setQ] = useState("");

  const nearest = useMemo(() => {
    if (!loc) return [];
    return directory
      .filter((n) => n.latitude != null && n.longitude != null)
      .map((n) => ({ ...n, _d: haversineKm(loc, { lat: n.latitude!, lng: n.longitude! }) }))
      .sort((a, b) => a._d - b._d)
      .slice(0, 6);
  }, [directory, loc]);

  const filteredDirectory = useMemo(() => {
    if (!q.trim()) return directory;
    const term = q.toLowerCase();
    return directory.filter((n) =>
      `${n.name} ${n.city} ${n.species_support.join(" ")}`.toLowerCase().includes(term),
    );
  }, [directory, q]);

  const cityGroups = useMemo(() => {
    const map = new Map<string, Ngo[]>();
    for (const n of filteredDirectory) {
      const key = (n.city || "Unlisted").trim();
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [filteredDirectory]);

  return (
    <div className="pb-20">
      {/* HERO */}
      <section className="relative -mx-4 sm:-mx-6 px-4 sm:px-6 pt-14 pb-16 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[560px] glow-primary pointer-events-none" />
        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-secondary/50 text-xs text-muted-foreground mb-6">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
            </span>
            <span><b className="text-foreground">{stats.active}</b> active rescues right now</span>
          </div>

          <h1 className="text-5xl sm:text-7xl font-bold tracking-tight leading-[0.95]">
            India's animal rescue<br />
            <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">network, on tap.</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
            {stats.ngos}+ verified rescuers across {stats.cities} cities. See an injured animal — call the closest team, or report it in 45 seconds.
          </p>

          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            <Link
              to="/report"
              className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-5 h-11 rounded-md font-medium shadow-[0_0_0_1px_rgba(255,59,48,0.4),0_10px_30px_-10px_rgba(255,59,48,0.7)] hover:brightness-110 transition-all"
            >
              <Siren className="w-4 h-4" /> Report an emergency
            </Link>
            <Link
              to="/ngos"
              className="inline-flex items-center gap-2 border border-border bg-secondary/50 hover:bg-secondary text-foreground px-5 h-11 rounded-md font-medium transition-colors"
            >
              Browse directory <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {!loc && (
            <button
              onClick={request}
              className="mt-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Navigation className="w-3 h-3" />
              {status === "denied" ? "Location denied — retry to see nearest rescuers" : "Enable location for nearest-first results"}
            </button>
          )}
        </div>
      </section>

      {/* STATS STRIP */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border rounded-xl overflow-hidden border border-border">
        <Stat icon={<ShieldCheck className="w-4 h-4" />} value={stats.ngos} label="Verified NGOs" />
        <Stat icon={<MapPin className="w-4 h-4" />} value={stats.cities} label="Cities covered" />
        <Stat icon={<Activity className="w-4 h-4" />} value={stats.rescued} label="Animals saved" />
        <Stat icon={<Radio className="w-4 h-4" />} value={stats.today} label="Reported today" pulse />
      </section>

      {/* NEAREST */}
      {loc && (
        <section className="mt-16">
          <SectionHead
            eyebrow="Nearest to you"
            title="Closest rescuers"
            sub={`Anchored at ${loc.label ?? `${loc.lat.toFixed(2)}, ${loc.lng.toFixed(2)}`}`}
          />
          {nearest.length === 0 ? (
            <div className="mt-6 rounded-xl border border-border bg-card p-8 text-muted-foreground">
              No plotted rescuers found near you yet.
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {nearest.map((n) => (
                <NearestCard key={n.id} n={n} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* DIRECTORY */}
      <section className="mt-16">
        <SectionHead
          eyebrow="Directory"
          title="Every verified rescuer"
          right={
            <Link to="/ngos" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              Full search <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />

        <div className="mt-4 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search city, species, or organisation…"
            className="w-full bg-card border border-border rounded-lg pl-10 pr-4 h-11 text-sm placeholder:text-muted-foreground/70 focus:border-primary/60 focus:ring-2 focus:ring-primary/20 outline-none transition"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-mono">
            {filteredDirectory.length}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cityGroups.slice(0, 12).map(([city, list]) => (
            <div key={city} className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-colors">
              <div className="flex items-baseline justify-between border-b border-border pb-2 mb-3">
                <h3 className="font-semibold">{city}</h3>
                <span className="text-xs font-mono text-muted-foreground">{list.length}</span>
              </div>
              <ul className="space-y-2">
                {list.slice(0, 5).map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium flex items-center gap-1.5">
                        {n.name}
                        {n.verified && <ShieldCheck className="w-3 h-3 text-primary shrink-0" />}
                      </div>
                      {n.phone && (
                        <a href={`tel:${n.phone}`} className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1 mt-0.5 font-mono">
                          <Phone className="w-2.5 h-2.5" /> {n.phone}
                        </a>
                      )}
                    </div>
                  </li>
                ))}
                {list.length > 5 && (
                  <li className="text-xs text-muted-foreground pt-1">+ {list.length - 5} more</li>
                )}
              </ul>
            </div>
          ))}
        </div>

        {cityGroups.length === 0 && (
          <div className="mt-8 text-center text-muted-foreground">
            No matches. <Link to="/ngos" className="text-primary underline underline-offset-4">Open full directory</Link>
          </div>
        )}
      </section>

      {/* LIVE WIRE */}
      <section className="mt-16 grid lg:grid-cols-3 gap-6">
        <div>
          <div className="eyebrow">Live wire</div>
          <h2 className="text-3xl font-bold tracking-tight mt-1">Reports coming in</h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            A real-time feed of cases opened by reporters across the country.
          </p>
          <Link to="/cases" className="mt-4 inline-flex items-center gap-1 text-sm text-primary hover:underline underline-offset-4">
            All cases <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="lg:col-span-2 rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {live.length === 0 ? (
            <div className="p-8 text-muted-foreground text-center text-sm">Wire is quiet. Waiting for the next report…</div>
          ) : (
            live.map((c) => (
              <div key={c.id} className="p-4 flex items-center gap-3 hover:bg-secondary/40 transition-colors">
                <div className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border ${statusColor(c.status)}`}>
                  {c.status.replace("_", " ")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{c.species}</div>
                  <div className="text-xs text-muted-foreground truncate">{c.location_text}</div>
                </div>
                <div className="text-xs text-muted-foreground font-mono shrink-0">
                  {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ icon, value, label, pulse }: { icon: React.ReactNode; value: number; label: string; pulse?: boolean }) {
  return (
    <div className="bg-card p-5 relative">
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <span className="text-primary">{icon}</span>
        <span className="uppercase tracking-wider">{label}</span>
        {pulse && (
          <span className="relative flex h-1.5 w-1.5 ml-auto">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
          </span>
        )}
      </div>
      <CountUp value={value} className="block mt-2 text-3xl md:text-4xl font-bold tracking-tight" />
    </div>
  );
}

function SectionHead({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">{title}</h2>
        {sub && <div className="text-xs text-muted-foreground mt-1 font-mono">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

function NearestCard({ n }: { n: Ngo & { _d: number } }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col hover:border-primary/40 transition-colors group">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate flex items-center gap-1.5">
            {n.name}
            {n.verified && <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
            <MapPin className="w-3 h-3" /> {n.city}
          </div>
        </div>
        <span className="text-xs font-mono bg-primary/10 border border-primary/30 text-primary px-2 py-0.5 rounded shrink-0">
          {n._d.toFixed(1)} km
        </span>
      </div>
      <div className="mt-4 flex gap-2">
        {n.phone ? (
          <a href={`tel:${n.phone}`} className="flex-1 inline-flex items-center justify-center gap-1.5 bg-primary text-primary-foreground rounded-md h-9 text-sm font-medium hover:brightness-110 transition-all">
            <Phone className="w-3.5 h-3.5" /> Call
          </a>
        ) : (
          <span className="flex-1 text-center text-xs text-muted-foreground border border-border rounded-md h-9 inline-flex items-center justify-center">No phone</span>
        )}
        {n.latitude != null && n.longitude != null && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center border border-border rounded-md h-9 w-9 hover:bg-secondary transition-colors"
            title="Directions"
          >
            <Navigation className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
}
