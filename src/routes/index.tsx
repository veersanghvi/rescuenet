import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Siren, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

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
      { title: "rescuenear.me | Live animal rescue index for India" },
      {
        name: "description",
        content:
          "Live counts of active animal rescues, verified NGOs, and animals saved across India. Report an injured animal in under a minute.",
      },
    ],
  }),
  component: Home,
});

const STATUS_META: Record<string, { label: string; color: string; dot: string }> = {
  reported: { label: "Reported", color: "text-[#E63946]", dot: "bg-[#E63946]" },
  assigned: { label: "Assigned", color: "text-amber-600", dot: "bg-amber-500" },
  in_progress: { label: "En route", color: "text-blue-600", dot: "bg-blue-500" },
  rescued: { label: "Rescued", color: "text-[#2A9D8F]", dot: "bg-[#2A9D8F]" },
  closed: { label: "Closed", color: "text-slate-500", dot: "bg-slate-400" },
  cancelled: { label: "Cancelled", color: "text-slate-500", dot: "bg-slate-400" },
};

function useCounters() {
  const [c, setC] = useState({ ngos: 0, cases: 0, rescued: 0, active: 0, today: 0, cities: 0 });
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const [ngos, cases, rescued, active, today, cityRows] = await Promise.all([
        supabase.from("ngos").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["rescued", "closed"]),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["reported", "assigned", "in_progress"]),
        supabase.from("cases").select("*", { count: "exact", head: true }).gte("created_at", startOfDay.toISOString()),
        supabase.from("ngos").select("city"),
      ]);
      if (cancelled) return;
      const cities = new Set((cityRows.data ?? []).map((r: { city: string | null }) => (r.city ?? "").trim()).filter(Boolean));
      setC({
        ngos: ngos.count ?? 0,
        cases: cases.count ?? 0,
        rescued: rescued.count ?? 0,
        active: active.count ?? 0,
        today: today.count ?? 0,
        cities: cities.size,
      });
    }
    load();
    const t = setInterval(load, 15_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);
  return c;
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
      .then(({ data }) => {
        if (mounted && data) setCases(data as LiveCase[]);
      });
    const channel = supabase
      .channel("home-cases")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cases" },
        (payload) => {
          setCases((prev) => {
            if (payload.eventType === "INSERT") return [payload.new as LiveCase, ...prev].slice(0, 8);
            if (payload.eventType === "UPDATE")
              return prev.map((c) => (c.id === (payload.new as LiveCase).id ? (payload.new as LiveCase) : c));
            return prev;
          });
        },
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);
  return cases;
}

function CountUp({ value, className }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const start = display;
    const delta = value - start;
    if (delta === 0) return;
    const duration = 900;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + delta * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className={className}>{display.toLocaleString("en-IN")}</span>;
}

function Home() {
  const stats = useCounters();
  const cases = useLiveCases();

  return (
    <div className="space-y-10 pb-16">
      {/* LIVE badge */}
      <div className="flex items-center justify-center gap-3 pt-2">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E63946] opacity-70" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E63946]" />
        </span>
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">
          Live · India · updated every 15s
        </span>
      </div>

      {/* HERO NUMBER — active rescues right now */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <div className="text-sm font-bold uppercase tracking-[0.3em] text-[#E63946]">
          Active rescues right now
        </div>
        <div className="relative inline-block mt-3">
          <CountUp
            value={stats.active}
            className="block text-[140px] md:text-[220px] leading-none font-black text-slate-900 tracking-tighter tabular-nums"
          />
        </div>
        <p className="mt-4 text-lg md:text-xl text-slate-600 max-w-2xl mx-auto">
          animals across India waiting for help.{" "}
          <span className="font-bold text-slate-900">{stats.today}</span> reported today.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/report"
            className="inline-flex items-center justify-center gap-3 bg-[#E63946] hover:bg-[#d0303d] active:scale-[0.98] transition text-white text-lg font-bold py-5 px-8 rounded-2xl shadow-lg shadow-red-200"
          >
            <Siren className="w-6 h-6" />
            Report a rescue
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            to="/cases"
            className="inline-flex items-center justify-center gap-2 bg-white border-2 border-slate-200 hover:border-slate-300 transition text-slate-700 text-lg font-semibold py-5 px-6 rounded-2xl"
          >
            See every case
          </Link>
        </div>
      </motion.div>

      {/* THE NUMBERS GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <BigStat value={stats.rescued} label="Rescued" accent="#2A9D8F" />
        <BigStat value={stats.cases} label="Total cases" accent="#0f172a" />
        <BigStat value={stats.ngos} label="Verified NGOs" accent="#2A9D8F" />
        <BigStat value={stats.cities} label="Cities covered" accent="#0f172a" />
      </div>

      {/* LIVE TICKER of latest cases as numbers-first rows */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-slate-900">Latest reports</h2>
          <Link to="/cases" className="text-sm font-semibold text-[#2A9D8F] hover:underline">
            View all →
          </Link>
        </div>
        <ul>
          <AnimatePresence initial={false}>
            {cases.map((c, i) => {
              const meta = STATUS_META[c.status] ?? STATUS_META.reported;
              const live = c.status === "reported" || c.status === "assigned" || c.status === "in_progress";
              return (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="px-6 py-4 flex items-center gap-4 border-b border-slate-50 last:border-0"
                >
                  <div className="w-8 text-right font-black text-slate-300 tabular-nums text-sm">
                    #{String(i + 1).padStart(2, "0")}
                  </div>
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    {live && (
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${meta.dot}`} />
                    )}
                    <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${meta.dot}`} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-slate-900 truncate">
                      <span className="font-semibold">{c.species}</span>
                      <span className="text-slate-500"> · {c.location_text}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                    </div>
                  </div>
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${meta.color}`}>
                    {meta.label}
                  </span>
                </motion.li>
              );
            })}
            {cases.length === 0 && (
              <li className="px-6 py-8 text-sm text-slate-500 text-center">Waiting for the next report…</li>
            )}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}

function BigStat({ value, label, accent }: { value: number; label: string; accent: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <CountUp
        value={value}
        className="block text-5xl md:text-6xl font-black tracking-tight tabular-nums"
      />
      <div className="mt-2 text-xs font-bold uppercase tracking-widest text-slate-500" style={{ color: accent }}>
        {label}
      </div>
    </div>
  );
}
