import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowRight,
  Phone,
  Search,
  Navigation,
  MapPin,
  ShieldCheck,
  Radio,
  Activity,
  AlertCircle,
  RefreshCw,
  Cat,
  Dog,
  Bird,
  Rabbit,
  Fish,
  Bug,
  Siren,
  HeartPulse,
  PawPrint,
  X,
} from "lucide-react";
import { useLocation, haversineKm } from "@/lib/location-context";
import { usePersistedState } from "@/lib/use-persisted-state";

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
  priority: string;
  created_at: string;
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "rescuenear.me — India's animal rescue directory" },
      {
        name: "description",
        content:
          "Search verified animal-rescue NGOs across India. Report emergencies in 45 seconds, track rescues live, and find nearest help.",
      },
    ],
  }),
  component: Home,
});

type StatsState =
  | { kind: "loading" }
  | { kind: "error"; msg: string }
  | {
      kind: "ready";
      ngos: number;
      cases: number;
      rescued: number;
      active: number;
      today: number;
      cities: number;
      species: number;
    };

function useCounters() {
  const [s, setS] = useState<StatsState>({ kind: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const [ngos, cases, rescued, active, today, cityRows, speciesRows] = await Promise.all([
          supabase.from("ngos").select("*", { count: "exact", head: true }),
          supabase.from("cases").select("id", { count: "exact", head: true }),
          supabase
            .from("cases")
            .select("id", { count: "exact", head: true })
            .in("status", ["rescued", "closed"]),
          supabase
            .from("cases")
            .select("id", { count: "exact", head: true })
            .in("status", ["reported", "assigned", "in_progress"]),
          supabase
            .from("cases")
            .select("id", { count: "exact", head: true })
            .gte("created_at", startOfDay.toISOString()),
          supabase.from("ngos").select("city"),
          supabase.from("ngos").select("species_support"),
        ]);
        if (cancelled) return;
        const err = ngos.error || cases.error || rescued.error || active.error || today.error;
        if (err) {
          setS({ kind: "error", msg: err.message });
          return;
        }
        const cities = new Set(
          (cityRows.data ?? []).map((r) => (r.city ?? "").trim()).filter(Boolean),
        );
        const species = new Set<string>();
        (speciesRows.data ?? []).forEach((r) =>
          (r.species_support ?? []).forEach((sp) => species.add(sp)),
        );
        setS({
          kind: "ready",
          ngos: ngos.count ?? 0,
          cases: cases.count ?? 0,
          rescued: rescued.count ?? 0,
          active: active.count ?? 0,
          today: today.count ?? 0,
          cities: cities.size,
          species: species.size,
        });
      } catch (e) {
        if (!cancelled)
          setS({ kind: "error", msg: e instanceof Error ? e.message : "Failed to load" });
      }
    }
    load();
    const t = setInterval(load, 20_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [tick]);
  return {
    s,
    retry: () => {
      setS({ kind: "loading" });
      setTick((x) => x + 1);
    },
  };
}

type DirState =
  { kind: "loading" } | { kind: "error"; msg: string } | { kind: "ready"; ngos: Ngo[] };

function useDirectory() {
  const [d, setD] = useState<DirState>({ kind: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("ngos")
      .select("id,name,city,phone,website,species_support,verified,latitude,longitude")
      .order("verified", { ascending: false })
      .order("city")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setD({ kind: "error", msg: error.message });
        else setD({ kind: "ready", ngos: (data ?? []) as Ngo[] });
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);
  return {
    d,
    retry: () => {
      setD({ kind: "loading" });
      setTick((x) => x + 1);
    },
  };
}

type WireState =
  { kind: "loading" } | { kind: "error"; msg: string } | { kind: "ready"; cases: LiveCase[] };

function useLiveCases() {
  const [w, setW] = useState<WireState>({ kind: "loading" });
  useEffect(() => {
    let mounted = true;
    supabase
      .from("cases")
      .select("id, species, location_text, status, priority, created_at")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) setW({ kind: "error", msg: error.message });
        else setW({ kind: "ready", cases: (data ?? []) as LiveCase[] });
      });
    const ch = supabase
      .channel("home-cases-mo")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (p) => {
        setW((prev) => {
          if (prev.kind !== "ready") return prev;
          if (p.eventType === "INSERT")
            return { kind: "ready", cases: [p.new as LiveCase, ...prev.cases].slice(0, 8) };
          if (p.eventType === "UPDATE")
            return {
              kind: "ready",
              cases: prev.cases.map((c) =>
                c.id === (p.new as LiveCase).id ? (p.new as LiveCase) : c,
              ),
            };
          return prev;
        });
      })
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, []);
  return w;
}

function CountUp({ value, className }: { value: number; className?: string }) {
  const [d, setD] = useState(0);
  useEffect(() => {
    const start = d;
    const delta = value - start;
    if (delta === 0) return;
    const t0 = performance.now();
    const dur = 800;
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
  if (s === "rescued" || s === "closed") return "text-success bg-success/10 border-success/30";
  if (s === "in_progress" || s === "assigned")
    return "text-warning bg-warning/10 border-warning/30";
  return "text-primary bg-primary/10 border-primary/30";
}

const SPECIES_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dog: Dog,
  cat: Cat,
  bird: Bird,
  cattle: Rabbit,
  cow: Rabbit,
  wildlife: Bug,
  reptile: Fish,
  other: PawPrint,
};

function Home() {
  const { s: stats, retry: retryStats } = useCounters();
  const { d: dir, retry: retryDir } = useDirectory();
  const wire = useLiveCases();
  const { loc, request, status } = useLocation();

  const [q, setQ] = usePersistedState<string>("home.q", "");
  const [species, setSpecies] = usePersistedState<string | null>("home.species", null);
  const [city, setCity] = usePersistedState<string | null>("home.city", null);

  const allNgos = useMemo(() => (dir.kind === "ready" ? dir.ngos : []), [dir]);

  const speciesOptions = useMemo(() => {
    const set = new Set<string>();
    allNgos.forEach((n) => n.species_support.forEach((sp) => set.add(sp)));
    return [...set].sort();
  }, [allNgos]);

  const cityOptions = useMemo(() => {
    const m = new Map<string, number>();
    allNgos.forEach((n) => {
      const k = (n.city || "").trim();
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [allNgos]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return allNgos.filter((n) => {
      if (species && !n.species_support.includes(species)) return false;
      if (city && (n.city ?? "").trim() !== city) return false;
      if (
        term &&
        !`${n.name} ${n.city} ${n.species_support.join(" ")}`.toLowerCase().includes(term)
      )
        return false;
      return true;
    });
  }, [allNgos, q, species, city]);

  const nearest = useMemo(() => {
    if (!loc) return [];
    return filtered
      .filter((n) => n.latitude != null && n.longitude != null)
      .map((n) => ({ ...n, _d: haversineKm(loc, { lat: n.latitude!, lng: n.longitude! }) }))
      .sort((a, b) => a._d - b._d)
      .slice(0, 6);
  }, [filtered, loc]);

  const cityGroups = useMemo(() => {
    const map = new Map<string, Ngo[]>();
    for (const n of filtered) {
      const key = (n.city || "Unlisted").trim();
      const arr = map.get(key) ?? [];
      arr.push(n);
      map.set(key, arr);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  const anyFilter = !!(q || species || city);

  return (
    <div className="pb-12 sm:pb-16">
      {/* HERO */}
      <section className="relative -mx-4 sm:-mx-6 px-4 sm:px-6 pt-6 sm:pt-12 pb-8 sm:pb-12 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-[420px] glow-primary pointer-events-none"
          aria-hidden
        />
        <div className="relative max-w-4xl">
          <div className="eyebrow flex items-center gap-2">
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            India's 24/7 animal rescue network
          </div>

          <h1 className="mt-4 font-semibold tracking-tight leading-[1.02] text-[clamp(2.25rem,7vw,4.5rem)]">
            {stats.kind === "ready" ? (
              <CountUp value={stats.ngos} className="text-primary" />
            ) : stats.kind === "loading" ? (
              <span
                className="inline-block skeleton h-[0.9em] w-[3ch] align-middle"
                aria-label="Loading"
              />
            ) : (
              <span className="text-primary">—</span>
            )}
            <span className="ml-3">verified rescuers ready to help</span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl">
            Spotted an injured, stranded, or lost animal? Report it in under a minute with AI
            triage, or call the nearest verified NGO right now.
          </p>

          {/* Primary CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/report"
              className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 h-11 rounded-lg text-sm font-semibold hover:brightness-110 transition-all shadow-[0_8px_24px_-6px_color-mix(in_oklab,var(--color-primary)_55%,transparent)]"
            >
              <Siren className="w-4 h-4" /> Report an emergency
            </Link>
            <Link
              to="/ngos"
              className="inline-flex items-center justify-center gap-2 bg-card border border-border hover:border-foreground/40 hover:bg-secondary px-5 h-11 rounded-lg text-sm font-medium transition-colors"
            >
              <Phone className="w-4 h-4 text-primary" /> Find nearest NGO
            </Link>
            <Link
              to="/first-aid"
              className="inline-flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground px-3 h-11 rounded-lg hover:bg-secondary/60 transition-colors"
            >
              <HeartPulse className="w-4 h-4 text-primary" /> First-aid guide
            </Link>
          </div>

          {!loc && (
            <button
              onClick={request}
              className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 text-primary" />
              {status === "denied"
                ? "Location access denied — click to retry for nearest-first sorting"
                : "Enable location for distance sorting & nearest NGOs"}
            </button>
          )}
        </div>
      </section>

      {/* STATS STRIP */}
      <section
        aria-label="Network stats"
        className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border rounded-xl overflow-hidden border border-border"
      >
        <Stat
          icon={<ShieldCheck className="w-4 h-4" />}
          value={stats.kind === "ready" ? stats.ngos : null}
          label="Verified NGOs"
          loading={stats.kind === "loading"}
        />
        <Stat
          icon={<MapPin className="w-4 h-4" />}
          value={stats.kind === "ready" ? stats.cities : null}
          label="Cities covered"
          loading={stats.kind === "loading"}
        />
        <Stat
          icon={<Activity className="w-4 h-4" />}
          value={stats.kind === "ready" ? stats.rescued : null}
          label="Animals saved"
          loading={stats.kind === "loading"}
        />
        <Stat
          icon={<Radio className="w-4 h-4" />}
          value={stats.kind === "ready" ? stats.today : null}
          label="Reported today"
          loading={stats.kind === "loading"}
          pulse
        />
      </section>
      {stats.kind === "error" && (
        <div role="alert" className="mt-3 text-sm text-destructive flex items-center gap-2">
          <AlertCircle className="w-4 h-4" /> Live stats unavailable.
          <button
            onClick={retryStats}
            className="underline underline-offset-4 hover:text-foreground"
          >
            Retry
          </button>
        </div>
      )}

      {/* NEAREST (only when location + results) */}
      {loc && nearest.length > 0 && (
        <section className="mt-10">
          <SectionHead
            eyebrow="Nearest to you"
            title="Closest rescuers"
            sub={`Anchored at ${loc.label ?? `${loc.lat.toFixed(2)}, ${loc.lng.toFixed(2)}`}`}
            right={
              <Link
                to="/ngos"
                className="text-sm text-primary hover:underline inline-flex items-center gap-1"
              >
                Map & all NGOs <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearest.map((n) => (
              <NearestCard key={n.id} n={n} />
            ))}
          </div>
        </section>
      )}

      {/* QUICK DIRECTORY EXPLORER */}
      <section className="mt-10 sm:mt-12">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <div className="eyebrow">Directory</div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
              Browse by city & species
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {dir.kind === "ready" ? (
                <>
                  <span className="text-foreground font-medium tabular-nums">
                    {filtered.length}
                  </span>{" "}
                  of <span className="tabular-nums">{allNgos.length}</span> organizations shown
                </>
              ) : dir.kind === "loading" ? (
                "Loading directory…"
              ) : (
                "Directory unavailable"
              )}
            </p>
          </div>
          <Link
            to="/ngos"
            className="text-sm text-primary hover:underline inline-flex items-center gap-1 font-medium"
          >
            Open full directory & map <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Search input */}
        <label className="mt-4 block relative">
          <span className="sr-only">Search NGOs</span>
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none"
            aria-hidden
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search organisation, city, or species…"
            className="w-full bg-card border border-border rounded-lg pl-10 pr-20 h-11 sm:h-12 text-sm sm:text-base placeholder:text-muted-foreground/70 focus:border-primary/60 outline-none transition"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear search"
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-xs text-muted-foreground font-mono tabular-nums">
              {dir.kind === "ready" ? filtered.length : "—"}
            </span>
          </div>
        </label>

        {/* Species chips */}
        <div className="mt-4">
          <div className="eyebrow mb-2">Species</div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by species">
            <Chip active={species === null} onClick={() => setSpecies(null)}>
              All
            </Chip>
            {speciesOptions.length === 0 && dir.kind === "loading" && (
              <>
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="skeleton h-8 w-20 rounded-full" />
                ))}
              </>
            )}
            {speciesOptions.map((sp) => {
              const Icon = SPECIES_ICONS[sp.toLowerCase()] ?? PawPrint;
              return (
                <Chip
                  key={sp}
                  active={species === sp}
                  onClick={() => setSpecies(species === sp ? null : sp)}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="capitalize">{sp}</span>
                </Chip>
              );
            })}
          </div>
        </div>

        {/* City chips */}
        {cityOptions.length > 0 && (
          <div className="mt-3">
            <div className="eyebrow mb-2">Top cities</div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by city">
              <Chip active={city === null} onClick={() => setCity(null)}>
                All cities
              </Chip>
              {cityOptions.slice(0, 12).map(([c, n]) => (
                <Chip key={c} active={city === c} onClick={() => setCity(city === c ? null : c)}>
                  {c} <span className="font-mono text-[10px] opacity-65 tabular-nums">{n}</span>
                </Chip>
              ))}
            </div>
          </div>
        )}

        {anyFilter && (
          <div className="mt-3">
            <button
              onClick={() => {
                setQ("");
                setSpecies(null);
                setCity(null);
              }}
              className="text-xs text-primary hover:underline underline-offset-4 font-medium"
            >
              Reset all filters
            </button>
          </div>
        )}

        {/* DIRECTORY GRID */}
        <div className="mt-6">
          {dir.kind === "loading" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <div className="skeleton h-4 w-1/2 mb-3" />
                  <div className="space-y-2">
                    {[...Array(4)].map((_, j) => (
                      <div key={j} className="skeleton h-3 w-full" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {dir.kind === "error" && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-medium">Couldn't load the directory</div>
                <div className="text-sm text-muted-foreground mt-0.5">{dir.msg}</div>
                <button
                  onClick={retryDir}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
              </div>
            </div>
          )}

          {dir.kind === "ready" && cityGroups.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-secondary text-muted-foreground">
                <Search className="w-4 h-4" />
              </div>
              <div className="mt-3 font-medium">No rescuers match those filters</div>
              <p className="text-sm text-muted-foreground mt-1">
                Try clearing a filter or use AI search in the full directory.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  onClick={() => {
                    setQ("");
                    setSpecies(null);
                    setCity(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm bg-primary text-primary-foreground px-4 h-9 rounded-lg font-medium hover:brightness-110"
                >
                  Reset filters
                </button>
                <Link
                  to="/ngos"
                  className="inline-flex items-center gap-1.5 text-sm border border-border px-4 h-9 rounded-lg font-medium hover:bg-secondary"
                >
                  Open full search
                </Link>
              </div>
            </div>
          )}

          {dir.kind === "ready" && cityGroups.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cityGroups.slice(0, 12).map(([cty, list]) => (
                <article
                  key={cty}
                  className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-colors flex flex-col"
                >
                  <header className="flex items-baseline justify-between border-b border-border pb-2.5 mb-3">
                    <button
                      type="button"
                      onClick={() => setCity(city === cty ? null : cty)}
                      className="font-semibold text-base hover:text-primary transition-colors text-left"
                    >
                      {cty}
                    </button>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      {list.length}
                    </span>
                  </header>
                  <ul className="space-y-2.5 flex-1">
                    {list.slice(0, 5).map((n) => (
                      <li key={n.id} className="flex items-start justify-between gap-2 text-sm">
                        <div className="min-w-0">
                          <div className="truncate font-medium flex items-center gap-1.5">
                            <span className="truncate">{n.name}</span>
                            {n.verified && (
                              <ShieldCheck
                                className="w-3.5 h-3.5 text-primary shrink-0"
                                aria-label="Verified"
                              />
                            )}
                          </div>
                          {n.phone && (
                            <a
                              href={`tel:${n.phone}`}
                              className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1 mt-0.5 font-mono"
                            >
                              <Phone className="w-2.5 h-2.5" aria-hidden /> {n.phone}
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                    {list.length > 5 && (
                      <li className="pt-1">
                        <Link to="/ngos" className="text-xs text-primary hover:underline">
                          + {list.length - 5} more in {cty} →
                        </Link>
                      </li>
                    )}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* LIVE WIRE */}
      <section className="mt-14 grid lg:grid-cols-3 gap-6">
        <div>
          <div className="eyebrow">Live wire</div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
            Reports coming in
          </h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Real-time feed of emergency cases opened by citizens and volunteers across India.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              to="/cases"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline underline-offset-4 font-medium"
            >
              All cases <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/track"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              Track your case <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
        <div className="lg:col-span-2 rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {wire.kind === "loading" && (
            <div className="p-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="p-3 flex items-center gap-3">
                  <div className="skeleton h-5 w-16" />
                  <div className="flex-1 space-y-1.5">
                    <div className="skeleton h-3 w-1/3" />
                    <div className="skeleton h-3 w-2/3" />
                  </div>
                  <div className="skeleton h-3 w-14" />
                </div>
              ))}
            </div>
          )}
          {wire.kind === "error" && (
            <div role="alert" className="p-6 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Live wire disconnected</div>
                <div className="text-muted-foreground">{wire.msg}</div>
              </div>
            </div>
          )}
          {wire.kind === "ready" && wire.cases.length === 0 && (
            <div className="p-8 text-muted-foreground text-center text-sm">
              Wire is quiet. New reports appear here in real time.
            </div>
          )}
          {wire.kind === "ready" &&
            wire.cases.map((c) => (
              <Link
                key={c.id}
                to="/cases/$id"
                params={{ id: c.id }}
                className="p-3 sm:p-4 flex items-center gap-3 hover:bg-secondary/50 transition-colors"
              >
                <div
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider border shrink-0 ${statusColor(c.status)}`}
                >
                  {c.status.replace("_", " ")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate flex items-center gap-2">
                    <span>{c.species}</span>
                    {c.priority === "critical" && (
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-primary/15 text-primary">
                        Critical
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">{c.location_text}</div>
                </div>
                <div className="text-xs text-muted-foreground font-mono shrink-0 hidden sm:block">
                  {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-colors ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card text-foreground border-border hover:border-foreground/40 hover:bg-secondary"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({
  icon,
  value,
  label,
  pulse,
  loading,
}: {
  icon: React.ReactNode;
  value: number | null;
  label: string;
  pulse?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="bg-card p-4 sm:p-5 relative">
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <span className="text-primary" aria-hidden>
          {icon}
        </span>
        <span className="uppercase tracking-wider truncate">{label}</span>
        {pulse && !loading && (
          <span className="relative flex h-1.5 w-1.5 ml-auto" aria-hidden>
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
          </span>
        )}
      </div>
      {loading || value == null ? (
        <div className="skeleton h-9 w-20 mt-2" aria-label="Loading" />
      ) : (
        <CountUp
          value={value}
          className="block mt-2 text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight"
        />
      )}
    </div>
  );
}

function SectionHead({
  eyebrow,
  title,
  sub,
  right,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap">
      <div className="min-w-0">
        <div className="eyebrow">{eyebrow}</div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight mt-1">{title}</h2>
        {sub && <div className="text-xs text-muted-foreground mt-1 font-mono truncate">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

function NearestCard({ n }: { n: Ngo & { _d: number } }) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 flex flex-col hover:border-primary/40 transition-colors">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate flex items-center gap-1.5">
            <span className="truncate">{n.name}</span>
            {n.verified && (
              <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" aria-label="Verified" />
            )}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
            <MapPin className="w-3 h-3" aria-hidden /> {n.city}
          </div>
        </div>
        <span className="text-xs font-mono bg-primary/10 border border-primary/30 text-primary px-2 py-0.5 rounded-md shrink-0 tabular-nums">
          {n._d.toFixed(1)} km
        </span>
      </div>
      <div className="mt-4 flex gap-2">
        {n.phone ? (
          <a
            href={`tel:${n.phone}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-primary text-primary-foreground rounded-lg h-10 text-sm font-semibold hover:brightness-110 transition-all"
          >
            <Phone className="w-4 h-4" aria-hidden /> Call
          </a>
        ) : (
          <span className="flex-1 text-center text-xs text-muted-foreground border border-border rounded-lg h-10 inline-flex items-center justify-center">
            No phone listed
          </span>
        )}
        {n.latitude != null && n.longitude != null && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center border border-border rounded-lg h-10 w-10 hover:bg-secondary transition-colors"
            aria-label={`Directions to ${n.name}`}
          >
            <Navigation className="w-4 h-4" />
          </a>
        )}
      </div>
    </article>
  );
}
