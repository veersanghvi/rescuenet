import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { analyzeAbuseReportFn } from "@/lib/abuse.functions";
import { supabase } from "@/integrations/supabase/client";
import { useLocation } from "@/lib/location-context";
import { triageFromPhoto } from "@/lib/triage.functions";
import { SPECIES } from "@/lib/rescue-data";
import { z } from "zod";
import { toast } from "sonner";
import { Siren, MapPin, Loader2, CheckCircle2, Copy, HeartPulse, Sparkles, Share2, MessageCircle, Navigation, ShieldCheck } from "lucide-react";

const PRIORITIES = ["low", "medium", "high", "critical"] as const;

const schema = z.object({
  species: z.string().min(1, "Please select species"),
  description: z.string().min(10, "Please describe the situation"),
  location_text: z.string().min(5, "Please provide location details"),
  reporter_name: z.string().optional(),
  reporter_contact: z.string().optional(),
  priority: z.enum(PRIORITIES),
});

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report Emergency — rescuenear.me" },
      { name: "description", content: "Fast anonymous animal rescue reporting with AI triage." },
    ],
  }),
  component: ReportPage,
});

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadCasePhoto(file: File): Promise<string | null> {
  const ext = file.name.split(".").pop();
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("case-photos").upload(path, file);
  if (error) {
    console.error("Upload error:", error);
    return null;
  }
  return path;
}

function ReportPage() {
  const [loading, setLoading] = useState(false);
  const [species, setSpecies] = useState("");
  const [priority, setPriority] = useState<typeof PRIORITIES[number]>("medium");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; token: string } | null>(null);
  const [reportType, setReportType] = useState<"rescue" | "abuse">("rescue");
  const [mounted, setMounted] = useState(false);
  
  const triage = useServerFn(triageFromPhoto);
  const analyzeAbuse = useServerFn(analyzeAbuseReportFn);
  const { loc, request, status: locStatus } = useLocation();
  const coords = loc ? { lat: loc.lat, lng: loc.lng } : null;

  useEffect(() => { setMounted(true); }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));

    if (reportType === "rescue") {
      setTriaging(true);
      try {
        const dataUrl = await fileToDataUrl(f);
        const res = await triage({ data: { photoDataUrl: dataUrl } });
        if (res.species) setSpecies(res.species);
        if (res.severity) setPriority(res.severity as any);
        if (res.condition_summary) setDescription(prev => prev ? `${prev}\n\nAI Observation: ${res.condition_summary}` : `AI Observation: ${res.condition_summary}`);
        toast.info("AI Triage complete", { description: `Detected ${res.species} (${res.severity})` });
      } catch (err) {
        console.error("AI Triage failed:", err);
      } finally {
        setTriaging(false);
      }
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
        let ai_analysis = null;
        try {
          const photoUrl = file ? await fileToDataUrl(file) : undefined;
          const res = await analyzeAbuse({ data: { 
            description: description,
            photoDataUrl: photoUrl 
          }});
          ai_analysis = res;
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
            status: 'reported' as any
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
    return (
      <div className="mx-auto max-w-xl py-20 px-4 text-center">
        <div className="flex justify-center mb-6">
          <div className="h-20 w-20 rounded-full bg-success/10 border border-success/20 flex items-center justify-center">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
        </div>
        <h1 className="text-4xl font-bold tracking-tight">Report Received.</h1>
        <p className="mt-4 text-muted-foreground">
          {reportType === "abuse" 
            ? "Your anonymous abuse report is being peer-reviewed. You will earn RescueCoins once verified."
            : "Emergency services have been notified. A tracking token has been generated."}
        </p>

        <div className="mt-8 p-6 rounded-xl border border-border bg-card text-left">
          <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Your Tracking Token</div>
          <div className="flex items-center justify-between gap-4 bg-muted/50 p-3 rounded-lg border border-border">
            <code className="text-sm font-mono break-all">{submitted.token}</code>
            <button onClick={() => {
              navigator.clipboard.writeText(submitted.token);
              toast.success("Token copied");
            }} className="shrink-0 p-2 hover:bg-background rounded-md transition-colors">
              <Copy className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-[10px] text-muted-foreground font-mono leading-tight">
            SAVE THIS TOKEN. It is the only way to track progress or receive rewards anonymously.
          </p>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row gap-3">
          <Button asChild className="flex-1 bg-primary text-primary-foreground">
            <Link to="/track" search={{ token: submitted.token }}>Track Live Status</Link>
          </Button>
          <Button variant="outline" asChild className="flex-1">
            <Link to="/">Back to Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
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
              type="button"
              onClick={() => setReportType("rescue")}
              className={`px-3 py-1 text-[10px] font-mono uppercase tracking-widest rounded-md transition-all ${reportType === "rescue" ? "bg-foreground text-background" : "text-muted-foreground"}`}
            >
              Rescue
            </button>
            <button
              type="button"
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

      <form onSubmit={submit} className={`mt-6 border ${reportType === "abuse" ? "border-primary/60 shadow-[0_0_50px_-12px_rgba(255,59,48,0.2)]" : "border-foreground"} bg-card p-6 space-y-5 transition-all`}>
        {reportType === "abuse" && (
          <div className="bg-primary/5 border border-primary/20 p-3 flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-primary/80 leading-relaxed font-mono uppercase tracking-tight">
              <b>Anonymous Mode Active:</b> No personal information is required. Your session ID will be used to credit rewards upon verification.
            </div>
          </div>
        )}

        {/* Photo Upload */}
        <div className="space-y-2">
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Visual Evidence (Recommended)</label>
          <div className="relative group cursor-pointer border border-dashed border-border hover:border-primary/50 rounded-xl overflow-hidden aspect-video bg-muted/30 flex items-center justify-center">
            {preview ? (
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6">
                <div className="h-10 w-10 bg-background rounded-full flex items-center justify-center mx-auto mb-2 border border-border group-hover:border-primary/50">
                  <Sparkles className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <p className="text-xs text-muted-foreground">Click to upload or snap photo</p>
                {reportType === "rescue" && <p className="text-[9px] text-primary mt-1 uppercase font-mono tracking-wider">AI will auto-fill details</p>}
              </div>
            )}
            <input type="file" accept="image/*" onChange={handleFile} className="absolute inset-0 opacity-0 cursor-pointer" />
            {triaging && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin mb-2" />
                <p className="text-xs font-mono uppercase tracking-widest animate-pulse">AI Triage Active…</p>
              </div>
            )}
          </div>
        </div>

        {reportType === "rescue" && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Species</label>
              <select 
                value={species} 
                onChange={(e) => setSpecies(e.target.value)}
                className="w-full bg-background border border-border rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-primary outline-none"
              >
                <option value="">Select species</option>
                {SPECIES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Priority</label>
              <select 
                value={priority} 
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full bg-background border border-border rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-primary outline-none"
              >
                {PRIORITIES.map(p => <option key={p} value={p}>{p.toUpperCase()}</option>)}
              </select>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Description</label>
          <textarea
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={reportType === "abuse" ? 6 : 3}
            placeholder={reportType === "abuse" ? "Provide specific details of the abuse, neglect, or harm you witnessed..." : "Describe injury, behavior, or symptoms..."}
            className="w-full bg-background border border-border rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-primary outline-none resize-none"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Location Details</label>
          <div className="relative">
            <input
              name="location_text"
              required
              placeholder="Landmarks, street name, area..."
              defaultValue={loc?.label || ""}
              className="w-full bg-background border border-border rounded-lg p-2.5 pl-10 text-sm focus:ring-1 focus:ring-primary outline-none"
            />
            <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          </div>
          {locStatus === "granted" && (
            <p className="text-[10px] text-success font-mono uppercase flex items-center gap-1.5 mt-1">
              <Navigation className="h-2.5 w-2.5" /> GPS Coordinates Captured
            </p>
          )}
        </div>

        {reportType === "rescue" && (
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Your Name (Optional)</label>
              <input name="reporter_name" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm outline-none" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Contact Phone</label>
              <input name="reporter_contact" className="w-full bg-background border border-border rounded-lg p-2.5 text-sm outline-none" />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full ${reportType === "abuse" ? "bg-foreground text-background" : "bg-primary text-primary-foreground"} py-3 font-mono text-sm uppercase tracking-widest inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-colors`}
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</> : reportType === "abuse" ? <><ShieldCheck className="h-4 w-4" /> File Anonymous Report</> : <><Siren className="h-4 w-4" /> Submit rescue case</>}
        </button>
      </form>

      <div className="mt-8 text-center text-xs text-muted-foreground leading-relaxed">
        <p>By reporting, you agree to our emergency protocols.</p>
        <p className="mt-1">For urgent life-threatening situations, stay with the animal if safe.</p>
      </div>
    </div>
  );
}

function Button({ className, asChild, children, variant = "primary", ...props }: any) {
  const Comp = asChild ? "span" : "button";
  const styles = variant === "primary" ? "bg-primary text-primary-foreground" : "bg-transparent border border-border hover:bg-muted";
  return (
    <Comp className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${styles} ${className}`} {...props}>
      {children}
    </Comp>
  );
}
