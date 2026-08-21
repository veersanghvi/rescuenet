import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, lazy, Suspense, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { analyzeAbuseReportFn } from "@/lib/abuse.functions";
import { motion } from "framer-motion";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SPECIES } from "@/lib/rescue-data";
import { uploadCasePhoto } from "@/lib/photos";
import { compressImage, fileToDataUrl } from "@/lib/photo-compress";
import { triageFromPhoto, type TriageResult } from "@/lib/triage.functions";
import { Siren, MapPin, Loader2, CheckCircle2, Copy, HeartPulse, Sparkles, Share2, MessageCircle, Navigation, ShieldCheck } from "lucide-react";
import { useLocation } from "@/lib/location-context";

const RescueMap = lazy(() => import("@/components/rescue-map").then((m) => ({ default: m.RescueMap })));

const schema = z.object({
  species: z.string().min(1),
  description: z.string().trim().min(10, "Please describe what you see (10+ chars)").max(1000),
  location_text: z.string().trim().min(3, "Add a location").max(300),
  reporter_name: z.string().trim().max(100).optional().or(z.literal("")),
  reporter_contact: z.string().trim().max(100).optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "critical"]),
});

export const Route = createFileRoute("/report")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Report a rescue — rescuenear.me" },
      { name: "description", content: "Report an injured or stranded animal in under a minute. AI triage from your photo." },
    ],
  }),
  component: Report,
});

function Report() {
  const nav = useNavigate();
  const triage = useServerFn(triageFromPhoto);
  const analyzeAbuse = useServerFn(analyzeAbuseReportFn);
  const { loc, request, status: locStatus } = useLocation();

  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationText, setLocationText] = useState("");
  const [submitted, setSubmitted] = useState<{ id: string; token: string } | null>(null);
  const [reportType, setReportType] = useState<"rescue" | "abuse">("rescue");
  const [mounted, setMounted] = useState(false);
  const [species, setSpecies] = useState("Dog");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [description, setDescription] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<TriageResult | null>(null);

  useEffect(() => setMounted(true), []);

  // Auto-fill coords from global location once
  useEffect(() => {
    if (!coords && loc) {
      setCoords({ lat: loc.lat, lng: loc.lng });
      if (!locationText && loc.label) setLocationText(loc.label);
    }
  }, [loc, coords, locationText]);

  const useMyLocation = () => {
    if (loc) {
      setCoords({ lat: loc.lat, lng: loc.lng });
      if (loc.label && !locationText) setLocationText(loc.label);
      toast.success("Location captured");
    } else {
      request();
    }
  };

  const handleFile = async (f: File | null) => {
    if (!f) { setFile(null); return; }
    const compressed = await compressImage(f);
    setFile(compressed);
    setAiResult(null);
  };

  const runTriage = async () => {
    if (!file) return toast.error("Add a photo first");
    setAiLoading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await triage({ data: { photoDataUrl: dataUrl, notes: description } });
      setAiResult(res);
      if ((SPECIES as readonly string[]).includes(res.species)) setSpecies(res.species);
      const sevMap: Record<string, "low" | "medium" | "high" | "critical"> = {
        low: "low", medium: "medium", high: "high", critical: "critical",
      };
      setPriority(sevMap[res.severity]);
      const prefill = `${res.condition_summary}\n\nSuggested actions:\n- ${res.suggested_actions.join("\n- ")}`;
      setDescription((d) => (d.length < 20 ? prefill : d));
      toast.success("AI triage complete");
    } catch (e) {
      console.error(e);
      toast.error("AI triage unavailable");
    } finally {
      setAiLoading(false);
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const form = new FormData(e.currentTarget);
      const data = Object.fromEntries(form);
      
      let photo_path: string | null = null;
      if (file) {
        photo_path = await uploadCasePhoto(file);
      }

      const reporter_token = crypto.randomUUID();
      const sessionId = localStorage.getItem("report_session_id") || crypto.randomUUID();
      localStorage.setItem("report_session_id", sessionId);

      if (reportType === "abuse") {
        // AI Analysis first
        let ai_analysis = null;
        try {
          const photoUrl = file ? await fileToDataUrl(file) : undefined;
          ai_analysis = await analyzeAbuse({ data: { 
            description: description,
            photoDataUrl: photoUrl 
          }});
        } catch (e) {
          console.error("AI Analysis failed", e);
        }

        const { data: report, error } = await supabase
          .from("abuse_reports")
          .insert({
            description: description,
            location_text: (data.location_text as string) || "Unknown",
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            photo_url: photo_path,
            reporter_session_id: sessionId,
            ai_analysis: ai_analysis,
          })
          .select("id")
          .single();

        if (error) throw error;
        toast.success("Anonymous abuse report filed");
        setSubmitted({ id: report.id, token: reporter_token });
      } else {
        const parsed = schema.safeParse({
          ...data,
          species, priority, description,
        });
        if (!parsed.success) {
          toast.error(parsed.error.issues[0].message);
          return;
        }

        const { data: res, error } = await supabase
          .from("cases")
          .insert({
            species: parsed.data.species,
            description: parsed.data.description,
            location_text: parsed.data.location_text,
            reporter_name: parsed.data.reporter_name || null,
            reporter_contact: parsed.data.reporter_contact || null,
            reporter_token,
            priority: parsed.data.priority,
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            photo_url: photo_path,
          })
          .select("id")
          .single();
        if (error) throw error;
        toast.success("Rescue case created");
        setSubmitted({ id: res.id, token: reporter_token });
      }
    } catch (err) {
      console.error(err);
      toast.error("Could not submit. Try again.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    const trackUrl = `${window.location.origin}/cases/${submitted.id}?token=${submitted.token}`;
    const shareText = `I just reported an animal rescue case. Track live status here: ${trackUrl}`;
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto py-12">
        <div className="border-t-4 border-foreground pt-3">
          <div className="eyebrow">Confirmation · Filed</div>
          <h1 className="text-5xl md:text-6xl mt-1">Case submitted.</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Save this code. It's how you'll track your case privately.
          </p>
        </div>
        <div className="mt-6 border border-foreground p-4 flex items-center justify-between gap-3 bg-card">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tracking code</div>
            <div className="font-mono font-bold text-lg truncate">{submitted.token}</div>
          </div>
          <button
            onClick={() => { navigator.clipboard.writeText(submitted.token); toast.success("Copied"); }}
            className="border border-foreground px-3 py-2 hover:bg-foreground hover:text-background"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 bg-[#25D366] text-white px-4 py-3 font-mono text-xs uppercase tracking-widest">
            <MessageCircle className="h-4 w-4" /> Share on WhatsApp
          </a>
          <button
            onClick={async () => {
              if (navigator.share) { try { await navigator.share({ title: "rescuenear.me case", text: shareText, url: trackUrl }); } catch {} }
              else { navigator.clipboard.writeText(trackUrl); toast.success("Link copied"); }
            }}
            className="inline-flex items-center justify-center gap-2 border border-foreground px-4 py-3 font-mono text-xs uppercase tracking-widest hover:bg-foreground hover:text-background"
          >
            <Share2 className="h-4 w-4" /> Share tracking link
          </button>
          <button
            onClick={() => nav({ to: "/cases/$id", params: { id: submitted.id }, search: { token: submitted.token } })}
            className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 font-mono text-xs uppercase tracking-widest"
          >
            Track my case →
          </button>
          <Link to="/first-aid" className="inline-flex items-center justify-center gap-2 border border-foreground px-4 py-3 font-mono text-xs uppercase tracking-widest hover:bg-foreground hover:text-background">
            <HeartPulse className="h-4 w-4" /> Until help arrives
          </Link>
        </div>
        <div className="mt-6 flex items-center gap-2 text-[color:var(--color-success)]">
          <CheckCircle2 className="h-4 w-4" /> <span className="font-mono text-xs uppercase tracking-widest">Filed and dispatched</span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto">
      {/* Masthead */}
      <div className="border-t-4 border-foreground pt-3">
        <div className="flex items-center justify-between">
          <div className="eyebrow flex items-center gap-2">
            <span className="grid h-4 w-4 place-items-center bg-primary text-primary-foreground">
              <Siren className="h-2.5 w-2.5" />
            </span>
            Emergency Portal · 45 seconds
          </div>
          <div className="flex border border-foreground/20 p-0.5 rounded-lg bg-secondary/30">
            <button
              onClick={() => setReportType("rescue")}
              className={`px-3 py-1 text-[10px] font-mono uppercase tracking-widest rounded-md transition-all ${reportType === "rescue" ? "bg-foreground text-background" : "text-muted-foreground"}`}
            >
              Rescue
            </button>
            <button
              onClick={() => setReportType("abuse")}
              className={`px-3 py-1 text-[10px] font-mono uppercase tracking-widest rounded-md transition-all ${reportType === "abuse" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Abuse
            </button>
          </div>
        </div>
        <h1 className="text-5xl md:text-6xl mt-2 leading-none">
          {reportType === "rescue" ? "Report a rescue." : "Report abuse."}
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          {reportType === "rescue" 
            ? "Under a minute. AI can triage from your photo." 
            : "Fully anonymous. Peer-reviewed by verified volunteers. Earn rewards."}
        </p>
      </div>

      {/* Location banner */}
      <div className={`mt-4 border ${loc ? "border-[color:var(--color-primary)]" : "border-dashed border-foreground/50"} p-3 flex items-center justify-between gap-3`}>
        <div className="font-mono text-[11px] uppercase tracking-widest flex items-center gap-2 min-w-0">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {loc ? `Anchored: ${loc.label ?? `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)}`}` : locStatus === "denied" ? "Location denied" : "Location not set"}
          </span>
        </div>
        <button
          type="button"
          onClick={useMyLocation}
          className="shrink-0 inline-flex items-center gap-1 border border-foreground px-2 py-1 font-mono text-[10px] uppercase tracking-widest hover:bg-foreground hover:text-background"
        >
          <Navigation className="w-3 h-3" /> {loc ? "Use in form" : "Enable GPS"}
        </button>
      </div>

      <form onSubmit={submit} className={`mt-6 border ${reportType === "abuse" ? "border-primary/60 shadow-[0_0_50px_-12px_rgba(255,59,48,0.2)]" : "border-foreground"} bg-card p-6 space-y-5 transition-all`}>
        {reportType === "abuse" && (
          <div className="bg-primary/5 border border-primary/20 p-3 flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-primary/80 leading-relaxed font-mono uppercase tracking-tight">
              <b>Anonymous Mode Active:</b> No personal information is required. Your session ID will be used to credit rewards upon verification.
            </div>
          </div>
        )}
        <Field label="Photo" hint="Recommended — enables AI triage">
          <input
            id="photo"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            className="w-full border border-foreground/40 px-2 py-2 font-mono text-xs"
          />
          {file && (
            <div className="mt-2 flex items-center justify-between gap-3 border border-foreground/40 p-3">
              <div className="font-mono text-[11px] text-muted-foreground truncate">
                {file.name} · {(file.size / 1024).toFixed(0)} KB
              </div>
              <button type="button" onClick={runTriage} disabled={aiLoading} className="inline-flex items-center gap-1 border border-foreground px-2 py-1 font-mono text-[10px] uppercase tracking-widest hover:bg-foreground hover:text-background disabled:opacity-50">
                {aiLoading ? <><Loader2 className="h-3 w-3 animate-spin" /> Analyzing…</> : <><Sparkles className="h-3 w-3" /> AI triage</>}
              </button>
            </div>
          )}
          {aiResult && (
            <div className="mt-3 border border-[color:var(--color-primary)]/60 p-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[color:var(--color-primary)] flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> AI assessment
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div><span className="text-muted-foreground">Species:</span> <b>{aiResult.species}</b></div>
                <div><span className="text-muted-foreground">Severity:</span> <b className="uppercase">{aiResult.severity}</b></div>
              </div>
              <p className="mt-2 text-sm">{aiResult.condition_summary}</p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Prefilled — edit anything before submitting.</p>
            </div>
          )}
        </Field>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Species">
            <select value={species} onChange={(e) => setSpecies(e.target.value)} className="w-full border border-foreground/40 px-2 py-2 font-mono text-sm bg-transparent">
              {SPECIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Priority">
            <select value={priority} onChange={(e) => setPriority(e.target.value as any)} className="w-full border border-foreground/40 px-2 py-2 font-mono text-sm bg-transparent">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High — needs help today</option>
              <option value="critical">Critical — life-threatening</option>
            </select>
          </Field>
        </div>

        <Field label="What's happening">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="Injured, bleeding from left leg, unable to walk. Near the market entrance."
            className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent"
            required
          />
        </Field>

        <Field label="Pin the location">
          <div className="flex gap-2">
            <input
              name="location_text"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Street, landmark, city"
              required
              className="flex-1 border border-foreground/40 px-2 py-2 text-sm bg-transparent"
            />
            <button type="button" onClick={useMyLocation} className="border border-foreground px-3 py-2 hover:bg-foreground hover:text-background" title="Use my GPS">
              <MapPin className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2">
            {mounted ? (
              <Suspense fallback={<div className="h-[220px] border border-foreground bg-muted animate-pulse" />}>
                <RescueMap value={coords} onChange={setCoords} />
              </Suspense>
            ) : (
              <div className="h-[220px] border border-foreground bg-muted" />
            )}
          </div>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {coords ? `GPS · ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : "Tap the map to drop a pin, or hit the GPS button."}
          </p>
        </Field>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Your name (optional)">
            <input name="reporter_name" maxLength={100} className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
          </Field>
          <Field label="Phone / email (optional)">
            <input name="reporter_contact" maxLength={100} className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
          </Field>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`w-full ${reportType === "abuse" ? "bg-foreground text-background" : "bg-primary text-primary-foreground"} py-3 font-mono text-sm uppercase tracking-widest inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-colors`}
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</> : reportType === "abuse" ? <><ShieldCheck className="h-4 w-4" /> File Anonymous Report</> : <><Siren className="h-4 w-4" /> Submit rescue case</>}
        </button>
      </form>
    </motion.div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="font-mono text-[10px] uppercase tracking-widest">{label}</span>
        {hint && <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
