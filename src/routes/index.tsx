import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Siren,
  LifeBuoy,
  HeartHandshake,
  Search,
  MapPin,
  Users,
  ArrowRight,
  Radio,
  ClipboardList,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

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
      { title: "rescuenear.me | Report an animal rescue near you" },
      {
        name: "description",
        content:
          "Report injured street animals in seconds. Get connected to verified NGOs across India, follow live case updates, and learn what to do until help arrives.",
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

function useLiveCases() {
  const [cases, setCases] = useState<LiveCase[]>([]);
  useEffect(() => {
    let mounted = true;
    supabase
      .from("cases")
      .select("id, species, location_text, status, priority, created_at")
      .order("created_at", { ascending: false })
      .limit(12)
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
            if (payload.eventType === "INSERT") {
              return [payload.new as LiveCase, ...prev].slice(0, 12);
            }
            if (payload.eventType === "UPDATE") {
              return prev.map((c) => (c.id === (payload.new as LiveCase).id ? (payload.new as LiveCase) : c));
            }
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

function useCounters() {
  const [c, setC] = useState({ ngos: 0, cases: 0, rescued: 0, active: 0 });
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [ngos, cases, rescued, active] = await Promise.all([
        supabase.from("ngos").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["rescued", "closed"]),
        supabase.from("cases").select("*", { count: "exact", head: true }).in("status", ["reported", "assigned", "in_progress"]),
      ]);
      if (cancelled) return;
      setC({
        ngos: ngos.count ?? 0,
        cases: cases.count ?? 0,
        rescued: rescued.count ?? 0,
        active: active.count ?? 0,
      });
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);
  return c;
}

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const start = display;
    const delta = value - start;
    if (delta === 0) return;
    const duration = 700;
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
  return <>{display.toLocaleString("en-IN")}</>;
}

function Home() {
  const cases = useLiveCases();
  const stats = useCounters();

  const marquee = useMemo(
    () => cases.slice(0, 8).map((c) => `${c.location_text.split(",").slice(-1)[0].trim() || "India"}: ${c.species} · ${STATUS_META[c.status]?.label ?? c.status}`),
    [cases],
  );

  return (
    <div className="space-y-8 pb-10">
      {/* Live activity marquee */}
      <div className="bg-white border border-slate-200 rounded-full py-2.5 px-4 flex items-center shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 shrink-0 border-r border-slate-200 pr-4 mr-4">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E63946] opacity-60"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E63946]"></span>
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Live</span>
        </div>
        <div className="relative flex-1 overflow-hidden">
          {marquee.length === 0 ? (
            <span className="text-sm text-slate-500">Waiting for the next report…</span>
          ) : (
            <div className="flex gap-10 whitespace-nowrap animate-marquee">
              {[...marquee, ...marquee].map((m, i) => (
                <span key={i} className="text-sm text-slate-700">{m}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hero card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-8 md:p-12 shadow-xl shadow-slate-200/60 border border-slate-100 relative overflow-hidden"
      >
        <div className="absolute -top-8 -right-8 w-64 h-64 bg-[#E63946]/5 rounded-full pointer-events-none" />
        <div className="absolute top-8 right-8 hidden md:block opacity-[0.06]">
          <HeartHandshake className="w-40 h-40 text-[#2A9D8F]" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Found an animal in <span className="text-[#E63946]">distress?</span>
          </h1>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed">
            Report the location in under a minute. We'll route it to the nearest verified
            rescue NGO — you get a private tracking code to follow every update.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <Link
              to="/report"
              className="inline-flex items-center justify-center gap-3 bg-[#E63946] hover:bg-[#d0303d] active:scale-[0.98] transition text-white text-lg font-bold py-5 px-8 rounded-2xl shadow-lg shadow-red-200"
            >
              <Siren className="w-6 h-6" />
              Report a rescue
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/first-aid"
              className="inline-flex items-center justify-center gap-2 bg-white border-2 border-slate-200 hover:border-[#2A9D8F] hover:text-[#2A9D8F] transition text-slate-700 text-lg font-semibold py-5 px-6 rounded-2xl"
            >
              <LifeBuoy className="w-5 h-5" />
              Until help arrives
            </Link>
          </div>
          <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
            <ClipboardList className="w-4 h-4" />
            Anonymous. No signup. Free.
          </div>
        </div>
      </motion.div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <QuickTile to="/ngos" icon={<Search className="w-5 h-5" />} label="Find NGO" sub={`${stats.ngos}+ verified`} tone="teal" />
        <QuickTile to="/track" icon={<Radio className="w-5 h-5" />} label="Track case" sub="Live updates" tone="blue" />
        <QuickTile to="/lost-found" icon={<MapPin className="w-5 h-5" />} label="Lost & found" sub="Community board" tone="orange" />
        <QuickTile to="/dashboard" icon={<Users className="w-5 h-5" />} label="Volunteer" sub="Ops dashboard" tone="purple" />
      </div>

      {/* Live feed + stats */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-900">Live rescue feed</h2>
            <Link to="/cases" className="text-sm font-semibold text-[#2A9D8F] hover:underline">View all →</Link>
          </div>
          <ul className="divide-y divide-slate-100">
            <AnimatePresence initial={false}>
              {cases.slice(0, 6).map((c) => {
                const meta = STATUS_META[c.status] ?? STATUS_META.reported;
                const isLive = c.status === "reported" || c.status === "assigned" || c.status === "in_progress";
                return (
                  <motion.li
                    key={c.id}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="py-3 flex items-center gap-3"
                  >
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      {isLive && (
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${meta.dot}`} />
                      )}
                      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${meta.dot}`} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-slate-900 truncate">
                        <span className="font-semibold">{c.species}</span>
                        <span className="text-slate-500"> · {c.location_text}</span>
                      </div>
                      <div className="text-xs text-slate-500">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</div>
                    </div>
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${meta.color}`}>{meta.label}</span>
                  </motion.li>
                );
              })}
              {cases.length === 0 && (
                <li className="py-6 text-sm text-slate-500 text-center">No recent cases. Be the first to report one.</li>
              )}
            </AnimatePresence>
          </ul>
        </div>

        <div className="space-y-3">
          <StatCard label="Verified NGOs" value={stats.ngos} accent="text-[#2A9D8F]" />
          <StatCard label="Active cases" value={stats.active} accent="text-[#E63946]" pulse />
          <StatCard label="Rescued & closed" value={stats.rescued} accent="text-slate-900" />
          <div className="bg-[#2A9D8F]/5 border border-[#2A9D8F]/20 rounded-2xl p-4 text-sm text-slate-700">
            <div className="font-bold text-[#1e6b62] mb-1">Are you an NGO or volunteer?</div>
            <Link to="/auth" className="text-[#2A9D8F] font-semibold hover:underline">Sign in to claim cases →</Link>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes marquee { 0% { transform: translateX(0);} 100% { transform: translateX(-50%);} }
        .animate-marquee { display: flex; animation: marquee 40s linear infinite; }
        .animate-marquee:hover { animation-play-state: paused; }
      `}</style>
    </div>
  );
}

function QuickTile({
  to,
  icon,
  label,
  sub,
  tone,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  sub: string;
  tone: "teal" | "blue" | "orange" | "purple";
}) {
  const tones = {
    teal: "bg-teal-50 text-[#2A9D8F]",
    blue: "bg-blue-50 text-blue-600",
    orange: "bg-orange-50 text-orange-600",
    purple: "bg-purple-50 text-purple-600",
  };
  return (
    <Link
      to={to}
      className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:border-slate-300 hover:shadow-md transition group"
    >
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${tones[tone]}`}>{icon}</div>
      <div className="font-bold text-slate-900">{label}</div>
      <div className="text-xs text-slate-500">{sub}</div>
    </Link>
  );
}

function StatCard({ label, value, accent, pulse }: { label: string; value: number; accent: string; pulse?: boolean }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</div>
        <div className={`text-3xl font-extrabold ${accent}`}>
          <CountUp value={value} />
        </div>
      </div>
      {pulse && (
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E63946] opacity-60"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E63946]"></span>
        </span>
      )}
    </div>
  );
}
