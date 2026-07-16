import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, Phone, Search, Siren, Navigation, MapPin } from "lucide-react";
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
      { title: "rescuenear.me — the animal rescue almanac of India" },
      { name: "description", content: "A directory of verified animal-rescue NGOs across India. Call directly, or report an injured animal in under a minute." },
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
      .limit(6)
      .then(({ data }) => { if (mounted && data) setCases(data as LiveCase[]); });
    const ch = supabase
      .channel("home-cases-ed")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (p) => {
        setCases((prev) => {
          if (p.eventType === "INSERT") return [p.new as LiveCase, ...prev].slice(0, 6);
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
    const t0 = performance.now(), dur = 1100;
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
  return <span className={`font-mono tabular-nums ${className ?? ""}`}>{d.toLocaleString("en-IN")}</span>;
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

  const byCity = useMemo(() => {
    const filtered = q.trim()
      ? directory.filter((n) =>
          `${n.name} ${n.city} ${n.species_support.join(" ")}`.toLowerCase().includes(q.toLowerCase()),
        )
      : directory;
    const map = new Map<string, Ngo[]>();
    for (const n of filtered) {
      const key = (n.city || "Unlisted").trim();
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [directory, q]);

  return (
    <div className="pb-16">
      {/* MASTHEAD */}
      <section className="border-t-4 border-foreground pt-3">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.35em] text-muted-foreground">
          <span>Vol. I · Est. 2026</span>
          <span className="hidden sm:inline">The animal rescue almanac</span>
          <span>New Delhi · Bombay · Bengaluru · +{Math.max(0, stats.cities - 3)}</span>
        </div>
        <h1 className="mt-2 font-serif leading-[0.85] tracking-tight">
          <span className="block text-[54px] sm:text-[96px] md:text-[128px]">
            rescuenear<span className="text-[color:var(--color-primary)]">.</span>me
          </span>
        </h1>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-widest">
          <span>A directory of India's animal rescuers</span>
          <span className="text-muted-foreground">— updated live from the field</span>
        </div>
      </section>

      {/* HEADLINE NUMBER — NGOs */}
      <section className="grid grid-cols-12 gap-6 items-end border-y border-foreground py-8 mt-6">
        <div className="col-span-12 md:col-span-8">
          <div className="eyebrow">The count, right now</div>
          <div className="flex items-baseline gap-6 mt-1">
            <CountUp value={stats.ngos} className="text-[110px] sm:text-[170px] md:text-[220px] leading-[0.85] tracking-tighter font-medium" />
            <div className="pb-3">
              <div className="font-serif text-2xl md:text-4xl italic">verified rescuers</div>
              <div className="font-mono text-[11px] text-muted-foreground uppercase tracking-widest mt-1">
                across <b className="text-foreground">{stats.cities}</b> cities · {stats.species} species
              </div>
            </div>
          </div>
        </div>
        <div className="col-span-12 md:col-span-4 md:border-l md:border-foreground md:pl-6 space-y-4">
          <MiniStat n={stats.active} label="Active rescues" pulse />
          <MiniStat n={stats.rescued} label="Animals saved" />
          <MiniStat n={stats.today} label="Reported today" />
        </div>
      </section>

      {/* ACTION STRIP */}
      <section className="grid grid-cols-12 gap-3 mt-8">
        <Link
          to="/report"
          className="col-span-12 md:col-span-7 group flex items-center justify-between gap-4 bg-[color:var(--color-primary)] text-white px-6 py-6 hover:opacity-95 transition"
        >
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] opacity-80">Emergency</div>
            <div className="font-serif text-3xl md:text-5xl">Report an injured animal</div>
            <div className="font-mono text-[11px] mt-1 opacity-90 uppercase tracking-widest">45 seconds · No login</div>
          </div>
          <Siren className="w-10 h-10 md:w-14 md:h-14 shrink-0 group-hover:rotate-12 transition" />
        </Link>
        <Link to="/track" className="col-span-6 md:col-span-2 border border-foreground p-5 flex flex-col justify-between hover:bg-foreground hover:text-background transition">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em]">Track</div>
          <div className="font-serif text-xl mt-4">a case →</div>
        </Link>
        <Link to="/lost-found" className="col-span-6 md:col-span-3 border border-foreground p-5 flex flex-col justify-between hover:bg-foreground hover:text-background transition">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em]">Lost & Found</div>
          <div className="font-serif text-xl mt-4">Post or match →</div>
        </Link>
      </section>

      {/* NEAREST TO YOU — location-aware */}
      <section className="mt-12">
        <div className="flex items-end justify-between border-b-2 border-foreground pb-3">
          <div>
            <div className="eyebrow">Nearest to you</div>
            <h2 className="font-serif text-3xl md:text-5xl">Closest rescuers</h2>
          </div>
          {loc ? (
            <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground text-right">
              <div>Anchored at</div>
              <div className="text-foreground">{loc.label ?? `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}`}</div>
            </div>
          ) : null}
        </div>

        {!loc ? (
          <div className="mt-6 border border-dashed border-foreground/60 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="font-serif text-2xl">Turn on location to see rescuers near you.</div>
              <p className="text-sm text-muted-foreground mt-1 max-w-xl">
                When an animal needs help you don't have time to look up your area. Enable it once — every page ranks by distance from then on.
              </p>
            </div>
            <button
              onClick={request}
              className="shrink-0 inline-flex items-center gap-2 bg-foreground text-background px-5 py-3 font-mono text-xs uppercase tracking-widest hover:opacity-90"
            >
              <Navigation className="w-4 h-4" />
              {status === "denied" ? "Retry location" : "Enable location"}
            </button>
          </div>
        ) : nearest.length === 0 ? (
          <div className="mt-6 text-muted-foreground italic font-serif">No plotted rescuers found near you yet.</div>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearest.map((n, i) => (
              <li key={n.id} className="border border-foreground p-4 bg-card flex flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-mono text-[10px] uppercase tracking-widest bg-foreground text-background px-1.5 py-0.5">
                    {n._d.toFixed(1)} km
                  </span>
                </div>
                <div className="font-serif text-xl mt-2 leading-tight">{n.name}</div>
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {n.city}
                </div>
                <div className="mt-auto pt-3 flex gap-2">
                  {n.phone ? (
                    <a href={`tel:${n.phone}`} className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[color:var(--color-primary)] text-white px-3 py-2 font-mono text-[11px] uppercase tracking-widest">
                      <Phone className="w-3 h-3" /> Call
                    </a>
                  ) : (
                    <span className="flex-1 text-center border border-foreground/30 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">No phone</span>
                  )}
                  {n.latitude != null && n.longitude != null && (
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`} target="_blank" rel="noopener noreferrer" className="border border-foreground px-3 py-2 hover:bg-foreground hover:text-background" title="Directions">
                      <Navigation className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* DIRECTORY */}
      <section className="mt-16">
        <div className="flex items-end justify-between border-b-2 border-foreground pb-3">
          <div>
            <div className="eyebrow">Section A</div>
            <h2 className="font-serif text-4xl md:text-6xl">The Directory</h2>
          </div>
          <Link to="/ngos" className="font-mono text-xs uppercase tracking-widest underline underline-offset-4 hover:text-[color:var(--color-primary)]">
            Full search & filters →
          </Link>
        </div>

        <div className="relative border-b border-foreground">
          <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a city, species, or organization…"
            className="w-full bg-transparent pl-6 py-4 outline-none font-serif text-lg placeholder:text-muted-foreground/70"
          />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {byCity.reduce((s, [, arr]) => s + arr.length, 0)} entries
          </div>
        </div>

        <div className="columns-1 md:columns-2 lg:columns-3 gap-x-10 mt-8">
          {byCity.slice(0, 30).map(([city, list]) => (
            <div key={city} className="break-inside-avoid mb-8">
              <div className="flex items-baseline justify-between border-b border-foreground/30 pb-1">
                <h3 className="font-serif text-xl">{city}</h3>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{list.length}</span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {list.slice(0, 8).map((n, i) => (
                  <li key={n.id} className="flex items-baseline gap-2 text-sm leading-snug">
                    <span className="font-mono text-muted-foreground text-[11px] w-5 shrink-0 pt-0.5">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="truncate">
                        <span className="font-medium">{n.name}</span>
                        {n.verified && <span className="ml-1 font-mono text-[9px] uppercase tracking-widest align-middle text-[color:var(--color-primary)]">✓</span>}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground flex items-center gap-2">
                        {n.phone ? (
                          <a href={`tel:${n.phone}`} className="hover:text-[color:var(--color-primary)] inline-flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5" /> {n.phone}
                          </a>
                        ) : (
                          <span className="italic opacity-70">no phone</span>
                        )}
                        {n.species_support.slice(0, 2).map((s) => (
                          <span key={s} className="opacity-70">· {s}</span>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
                {list.length > 8 && (
                  <li className="font-mono text-[11px] text-muted-foreground pl-7">
                    + {list.length - 8} more in {city}
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>

        {byCity.length === 0 && (
          <div className="mt-10 text-center text-muted-foreground italic font-serif">
            No rescuers match "{q}". Try a broader term or <Link to="/ngos" className="underline">open the full directory</Link>.
          </div>
        )}
      </section>

      {/* THE WIRE */}
      <section className="grid grid-cols-12 gap-6 border-t-4 border-foreground pt-6 mt-12">
        <div className="col-span-12 md:col-span-4">
          <div className="eyebrow">Section B</div>
          <h2 className="font-serif text-4xl md:text-5xl">The Wire</h2>
          <p className="text-sm text-muted-foreground mt-2">
            A live feed of rescue reports coming in from across the country.
          </p>
          <Link to="/cases" className="mt-3 inline-flex items-center gap-1 font-mono text-xs uppercase tracking-widest underline underline-offset-4">
            All cases <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
        <ul className="col-span-12 md:col-span-8 divide-y divide-foreground/20 border-t border-b border-foreground/40">
          {live.map((c, i) => (
            <li key={c.id} className="grid grid-cols-[auto_1fr_auto] gap-4 py-3 items-baseline">
              <span className="font-mono text-[11px] text-muted-foreground w-8">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <span className="font-serif text-lg">{c.species}</span>
                <span className="text-sm text-muted-foreground"> — {c.location_text}</span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground text-right">
                {c.status.replace("_", " ")} · {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
              </span>
            </li>
          ))}
          {live.length === 0 && (
            <li className="py-6 text-muted-foreground italic font-serif">Wire is quiet. Waiting for the next report…</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function MiniStat({ n, label, pulse }: { n: number; label: string; pulse?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-dotted border-foreground/40 pb-2">
      <div className="flex items-center gap-2">
        {pulse && (
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-70 bg-[color:var(--color-primary)]" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[color:var(--color-primary)]" />
          </span>
        )}
        <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{label}</span>
      </div>
      <CountUp value={n} className="text-2xl font-medium" />
    </div>
  );
}
