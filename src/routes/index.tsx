import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, Phone, Search, MapPin, Siren } from "lucide-react";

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
      {
        name: "description",
        content:
          "A directory of verified animal-rescue NGOs across India. Call directly, or report an injured animal in under a minute.",
      },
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
      .limit(5)
      .then(({ data }) => { if (mounted && data) setCases(data as LiveCase[]); });
    const ch = supabase
      .channel("home-cases-ed")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (p) => {
        setCases((prev) => {
          if (p.eventType === "INSERT") return [p.new as LiveCase, ...prev].slice(0, 5);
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
  return <span className={className} style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontVariantNumeric: "tabular-nums" }}>{d.toLocaleString("en-IN")}</span>;
}

const SERIF: React.CSSProperties = { fontFamily: "'Instrument Serif', 'Times New Roman', serif" };
const MONO: React.CSSProperties = { fontFamily: "'JetBrains Mono', ui-monospace, monospace" };

function Home() {
  const stats = useCounters();
  const directory = useDirectory();
  const live = useLiveCases();
  const [q, setQ] = useState("");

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
    <div className="pb-24" style={{ color: "#111" }}>
      {/* MASTHEAD */}
      <header className="border-y-4 border-black py-4 mb-6">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.35em]" style={MONO}>
          <span>Vol. I · Est. 2026</span>
          <span className="hidden sm:inline">The Animal Rescue Almanac</span>
          <span>New Delhi · Bombay · Bengaluru · +{Math.max(0, stats.cities - 3)}</span>
        </div>
        <h1 className="mt-3 leading-[0.85] tracking-tight text-black" style={SERIF}>
          <span className="block text-[54px] sm:text-[92px] md:text-[120px]">rescuenear<span style={{ color: "#E63946" }}>.</span>me</span>
        </h1>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-sm" style={MONO}>
          <span className="uppercase tracking-widest">A directory of India's animal rescuers</span>
          <span className="text-neutral-500">— updated live from the field</span>
        </div>
      </header>

      {/* THE HEADLINE NUMBER — NGOs */}
      <section className="grid grid-cols-12 gap-6 items-end border-b border-black pb-8 mb-8">
        <div className="col-span-12 md:col-span-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-neutral-500" style={MONO}>The count, right now</div>
          <div className="flex items-baseline gap-6 mt-1">
            <CountUp value={stats.ngos} className="text-[120px] sm:text-[180px] md:text-[240px] leading-[0.85] font-medium text-black tracking-tighter" />
            <div className="pb-4">
              <div className="text-2xl md:text-4xl italic" style={SERIF}>verified rescuers</div>
              <div className="text-sm text-neutral-500" style={MONO}>across <b className="text-black">{stats.cities}</b> Indian cities · {stats.species} species covered</div>
            </div>
          </div>
        </div>
        <div className="col-span-12 md:col-span-4 border-l-0 md:border-l border-black md:pl-6 space-y-4">
          <MiniStat n={stats.active} label="Active rescues" accent="#E63946" pulse />
          <MiniStat n={stats.rescued} label="Animals saved" accent="#111" />
          <MiniStat n={stats.today} label="Reported today" accent="#111" />
        </div>
      </section>

      {/* ACTION STRIP */}
      <section className="grid grid-cols-12 gap-4 mb-10">
        <Link
          to="/report"
          className="col-span-12 md:col-span-7 group flex items-center justify-between gap-4 bg-[#E63946] text-white px-6 py-6 hover:bg-[#c8303c] transition"
        >
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] opacity-80" style={MONO}>Emergency</div>
            <div className="text-3xl md:text-5xl" style={SERIF}>Report an injured animal</div>
            <div className="text-xs mt-1 opacity-90" style={MONO}>Takes 45 seconds · No login required</div>
          </div>
          <Siren className="w-10 h-10 md:w-14 md:h-14 shrink-0 group-hover:rotate-12 transition" />
        </Link>
        <Link to="/track" className="col-span-6 md:col-span-2 border border-black p-5 flex flex-col justify-between hover:bg-black hover:text-white transition">
          <div className="text-[10px] uppercase tracking-[0.3em]" style={MONO}>Track</div>
          <div className="text-xl mt-4" style={SERIF}>a case →</div>
        </Link>
        <Link to="/lost-found" className="col-span-6 md:col-span-3 border border-black p-5 flex flex-col justify-between hover:bg-black hover:text-white transition">
          <div className="text-[10px] uppercase tracking-[0.3em]" style={MONO}>Lost & Found</div>
          <div className="text-xl mt-4" style={SERIF}>Post or match →</div>
        </Link>
      </section>

      {/* THE DIRECTORY — main content */}
      <section className="mb-16">
        <div className="flex items-end justify-between border-b-2 border-black pb-3 mb-0">
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-neutral-500" style={MONO}>Section A</div>
            <h2 className="text-4xl md:text-6xl" style={SERIF}>The Directory</h2>
          </div>
          <Link to="/ngos" className="text-sm underline underline-offset-4 hover:text-[#E63946]" style={MONO}>
            Full search & filters →
          </Link>
        </div>

        <div className="relative border-b border-black">
          <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a city, species, or organization…"
            className="w-full bg-transparent pl-6 py-4 outline-none text-lg placeholder:text-neutral-400"
            style={SERIF}
          />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-widest text-neutral-500" style={MONO}>
            {byCity.reduce((s, [, arr]) => s + arr.length, 0)} entries
          </div>
        </div>

        {/* CITY COLUMNS — yellowpages feel */}
        <div className="columns-1 md:columns-2 lg:columns-3 gap-x-10 mt-8">
          {byCity.slice(0, 30).map(([city, list]) => (
            <div key={city} className="break-inside-avoid mb-8">
              <div className="flex items-baseline justify-between border-b border-neutral-300 pb-1">
                <h3 className="text-xl" style={SERIF}>{city}</h3>
                <span className="text-[10px] uppercase tracking-widest text-neutral-500" style={MONO}>{list.length}</span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {list.slice(0, 8).map((n, i) => (
                  <li key={n.id} className="flex items-baseline gap-2 text-sm leading-snug">
                    <span className="text-neutral-400 text-[11px] w-5 shrink-0 pt-0.5" style={MONO}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="truncate">
                        <span className="font-medium">{n.name}</span>
                        {n.verified && <span className="ml-1 text-[9px] uppercase tracking-widest align-middle text-[#2A9D8F]" style={MONO}>✓</span>}
                      </div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-2" style={MONO}>
                        {n.phone ? (
                          <a href={`tel:${n.phone}`} className="hover:text-[#E63946] inline-flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5" /> {n.phone}
                          </a>
                        ) : (
                          <span className="italic text-neutral-400">no phone</span>
                        )}
                        {n.species_support.slice(0, 2).map((s) => (
                          <span key={s} className="text-neutral-400">· {s}</span>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
                {list.length > 8 && (
                  <li className="text-[11px] text-neutral-500 pl-7" style={MONO}>
                    + {list.length - 8} more in {city}
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>

        {byCity.length === 0 && (
          <div className="mt-10 text-center text-neutral-500 italic" style={SERIF}>
            No rescuers match "{q}". Try a broader term or <Link to="/ngos" className="underline">open the full directory</Link>.
          </div>
        )}
      </section>

      {/* THE WIRE — live reports as a news wire */}
      <section className="grid grid-cols-12 gap-6 border-t-4 border-black pt-6">
        <div className="col-span-12 md:col-span-4">
          <div className="text-[10px] uppercase tracking-[0.3em] text-neutral-500" style={MONO}>Section B</div>
          <h2 className="text-4xl md:text-5xl" style={SERIF}>The Wire</h2>
          <p className="text-sm text-neutral-500 mt-2">
            A live feed of rescue reports coming in from across the country.
          </p>
          <Link to="/cases" className="mt-3 inline-flex items-center gap-1 text-sm underline underline-offset-4">
            All cases <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
        <ul className="col-span-12 md:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-300">
          {live.map((c, i) => (
            <li key={c.id} className="grid grid-cols-[auto_1fr_auto] gap-4 py-3 items-baseline">
              <span className="text-[11px] text-neutral-400 w-8" style={MONO}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <span className="text-lg" style={SERIF}>{c.species}</span>
                <span className="text-sm text-neutral-500"> — {c.location_text}</span>
              </div>
              <span className="text-[11px] uppercase tracking-widest text-neutral-500" style={MONO}>
                {c.status.replace("_", " ")} · {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
              </span>
            </li>
          ))}
          {live.length === 0 && (
            <li className="py-6 text-neutral-500 italic text-sm" style={SERIF}>Wire is quiet. Waiting for the next report…</li>
          )}
        </ul>
      </section>

      {/* COLOPHON */}
      <footer className="mt-16 pt-6 border-t border-neutral-300 flex flex-wrap items-baseline justify-between gap-3 text-[10px] uppercase tracking-[0.3em] text-neutral-500" style={MONO}>
        <span>Colophon · Instrument Serif & JetBrains Mono</span>
        <span>Data refreshes every 20 seconds</span>
        <span>Made for the animals of India</span>
      </footer>
    </div>
  );
}

function MiniStat({ n, label, accent, pulse }: { n: number; label: string; accent: string; pulse?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-dotted border-neutral-400 pb-2">
      <div className="flex items-center gap-2">
        {pulse && (
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-70" style={{ background: accent }} />
            <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: accent }} />
          </span>
        )}
        <span className="text-[11px] uppercase tracking-widest" style={{ ...MONO, color: "#555" }}>{label}</span>
      </div>
      <CountUp value={n} className="text-2xl font-medium" />
    </div>
  );
}
