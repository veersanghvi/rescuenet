import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Search, AlertCircle, Clock, Loader, CheckCircle, MapPin, Radio } from "lucide-react";
import { CaseTimeline } from "@/components/case-timeline";

const STATUS: Record<string, { label: string; icon: any; accent: string }> = {
  reported:    { label: "Reported",    icon: Clock,       accent: "var(--color-warning)" },
  assigned:    { label: "Assigned",    icon: Loader,      accent: "var(--color-primary)" },
  in_progress: { label: "In progress", icon: Loader,      accent: "var(--color-primary)" },
  rescued:     { label: "Rescued",     icon: CheckCircle, accent: "var(--color-success)" },
  closed:      { label: "Closed",      icon: CheckCircle, accent: "var(--color-muted-foreground)" },
  cancelled:   { label: "Cancelled",   icon: CheckCircle, accent: "var(--color-muted-foreground)" },
};

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [{ title: "Track a case — rescuenear.me" }, { name: "description", content: "Enter your private tracking code to see live status updates on a rescue case." }],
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

  useEffect(() => {
    if (!caseData?.id) return;
    const id = caseData.id;
    const channel = supabase
      .channel(`track-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "cases", filter: `id=eq.${id}` }, (payload) => {
        setCaseData((c: any) => ({ ...c, ...payload.new }));
        toast.info(`Status: ${(payload.new as any).status.replace("_", " ")}`);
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
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto">
      <div className="border-t-4 border-foreground pt-3">
        <div className="eyebrow">Section T · Live tracking</div>
        <h1 className="font-serif text-5xl md:text-6xl mt-1 leading-none">Track a case.</h1>
        <p className="text-sm text-muted-foreground mt-2">Enter your private code. Updates arrive live.</p>
      </div>

      <form onSubmit={lookup} className="mt-6 flex gap-2 border-b-2 border-foreground pb-3">
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Tracking code…"
          className="flex-1 bg-transparent border-0 outline-none font-mono text-lg uppercase tracking-widest placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground"
        />
        <button type="submit" disabled={loading} className="inline-flex items-center gap-2 bg-foreground text-background px-5 py-2 font-mono text-xs uppercase tracking-widest disabled:opacity-50">
          <Search className="w-4 h-4" /> Look up
        </button>
      </form>

      {loading && <div className="mt-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">Looking up case…</div>}

      {notFound && (
        <div className="mt-8 border border-dashed border-foreground/50 p-8 text-center flex flex-col items-center gap-3">
          <AlertCircle className="w-8 h-8 text-muted-foreground" />
          <div>
            <p className="font-serif text-2xl">Case not found</p>
            <p className="text-sm text-muted-foreground mt-1">Double-check your tracking code and try again.</p>
          </div>
        </div>
      )}

      {caseData && info && (
        <div className="mt-8 space-y-6">
          <article className="border border-foreground bg-card p-5">
            <div className="flex justify-between items-baseline gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest bg-foreground text-background px-1.5 py-0.5">
                {caseData.species}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest border px-2 py-1 inline-flex items-center gap-1" style={{ color: info.accent as string, borderColor: info.accent as string }}>
                {StatusIcon && <StatusIcon className="w-3 h-3" />}
                {info.label}
              </span>
            </div>
            {caseData.photo_url && (
              <img src={caseData.photo_url} alt="" className="mt-4 w-full h-56 object-cover border border-foreground" />
            )}
            <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap">{caseData.description}</p>
            <p className="mt-3 font-mono text-[11px] text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {caseData.location_text}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Opened · {new Date(caseData.created_at).toLocaleString()}
            </p>
          </article>

          <section className="border border-foreground bg-card p-5">
            <h2 className="font-serif text-2xl flex items-center gap-2">
              <Radio className="w-4 h-4 text-[color:var(--color-primary)] animate-pulse" /> Live timeline
            </h2>
            <div className="mt-4">
              <CaseTimeline updates={updates} />
            </div>
          </section>

          <div className="border border-dashed border-foreground/40 p-4 flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Need to file another case?</span>
            <Link to="/report" className="border border-foreground px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest hover:bg-foreground hover:text-background">
              New report →
            </Link>
          </div>
        </div>
      )}
    </motion.div>
  );
}
