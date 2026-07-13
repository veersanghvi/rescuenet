import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Search, AlertCircle, Clock, Loader, CheckCircle, MapPin, Radio } from "lucide-react";
import { CaseTimeline } from "@/components/case-timeline";

const STATUS: Record<string, { label: string; cls: string; icon: any }> = {
  reported:    { label: "Reported",    cls: "text-amber-700 bg-amber-50 border-amber-200",     icon: Clock },
  assigned:    { label: "Assigned",    cls: "text-blue-700  bg-blue-50  border-blue-200",      icon: Loader },
  in_progress: { label: "In progress", cls: "text-blue-700  bg-blue-50  border-blue-200",      icon: Loader },
  rescued:     { label: "Rescued",     cls: "text-emerald-700 bg-emerald-50 border-emerald-200", icon: CheckCircle },
  closed:      { label: "Closed",      cls: "text-slate-700 bg-slate-100 border-slate-200",    icon: CheckCircle },
  cancelled:   { label: "Cancelled",   cls: "text-slate-700 bg-slate-100 border-slate-200",    icon: CheckCircle },
};

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [{ title: "Track a case — Rescuenet" }, { name: "description", content: "Enter your private tracking code to see live status updates on a rescue case." }],
  }),
  component: Track,
});

function Track() {
  const [token, setToken] = useState("");
  const [caseData, setCaseData] = useState<any | null>(null);
  const [updates, setUpdates] = useState<any[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);

  const lookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!token.trim()) return toast.error("Enter a tracking code");
    setLoading(true); setNotFound(false); setCaseData(null); setUpdates([]);
    try {
      const { data, error } = await supabase
        .from("cases")
        .select("id, species, description, location_text, status, priority, created_at, photo_url")
        .eq("reporter_token", token.trim())
        .maybeSingle();
      if (error) throw error;
      if (!data) { setNotFound(true); return; }
      setCaseData(data);
      const { data: u } = await supabase.from("case_updates").select("*").eq("case_id", data.id).order("created_at", { ascending: false });
      setUpdates(u ?? []);
    } catch {
      toast.error("Lookup failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  // Live subscribe once we have a case id
  useEffect(() => {
    if (!caseData?.id) return;
    const id = caseData.id;
    const channel = supabase
      .channel(`track-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "cases", filter: `id=eq.${id}` }, (payload) => {
        setCaseData((c: any) => ({ ...c, ...payload.new }));
        toast.info(`Status: ${(payload.new as any).status.replace("_"," ")}`);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "case_updates", filter: `case_id=eq.${id}` }, (payload) => {
        setUpdates((prev) => [payload.new as any, ...prev]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [caseData?.id]);

  const info = caseData ? (STATUS[caseData.status] ?? STATUS.reported) : null;
  const StatusIcon = info?.icon;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Link to="/" className="p-2 -ml-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-bold text-xl text-slate-900 dark:text-white">Track case</h1>
      </div>

      <form onSubmit={lookup} className="flex gap-2">
        <input value={token} onChange={e => setToken(e.target.value)} placeholder="Enter tracking code…"
          className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2A9D8F]/25 focus:border-[#2A9D8F] font-mono" />
        <button type="submit" disabled={loading}
          className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2">
          <Search className="w-4 h-4" />
        </button>
      </form>

      {loading && <div className="text-center py-8 text-slate-400 text-sm">Looking up case…</div>}

      {notFound && (
        <div className="text-center py-8 flex flex-col items-center gap-3">
          <AlertCircle className="w-10 h-10 text-slate-300" />
          <div>
            <p className="text-slate-600 dark:text-slate-300 font-medium text-sm">Case not found</p>
            <p className="text-slate-400 text-xs mt-1">Double-check your tracking code and try again.</p>
          </div>
        </div>
      )}

      {caseData && info && (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col gap-4">
            <div className="flex justify-between items-start gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2A9D8F] bg-[#E9F6F4] px-2 py-0.5 rounded">
                {caseData.species}
              </span>
              <span className={`text-[10px] font-semibold uppercase tracking-wider border px-2 py-1 rounded inline-flex items-center gap-1 ${info.cls}`}>
                {StatusIcon && <StatusIcon className="w-3 h-3" />}
                {info.label}
              </span>
            </div>
            {caseData.photo_url && (
              <img src={caseData.photo_url} alt="" className="w-full h-52 object-cover rounded-lg border border-slate-200" />
            )}
            <p className="text-sm text-slate-700 dark:text-slate-200">{caseData.description}</p>
            <p className="text-xs text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3" /> {caseData.location_text}</p>
            <p className="text-[11px] text-slate-400">Opened {new Date(caseData.created_at).toLocaleString()}</p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h2 className="font-bold text-sm mb-4 flex items-center gap-2">
              <Radio className="w-4 h-4 text-primary animate-pulse" /> Live timeline
            </h2>
            <CaseTimeline updates={updates} />
          </div>
        </>
      )}
    </motion.div>
  );
}
