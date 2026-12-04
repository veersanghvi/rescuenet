import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, lazy, Suspense } from "react";
import { useServerFn } from "@tanstack/react-start";
import { analyzeAbuseReportFn } from "@/lib/abuse.functions";
import { supabase } from "@/integrations/supabase/client";
import { useLocation } from "@/lib/location-context";
import { triageFromPhoto, type TriageResult } from "@/lib/triage.functions";
import { ruleBasedTriage } from "@/lib/rule-triage";
import { uploadCasePhoto } from "@/lib/photos";
import { compressImage, fileToDataUrl } from "@/lib/photo-compress";
import { getOrCreateReportSessionId, saveRecentCaseToken } from "@/lib/recent-tokens";
import { SPECIES } from "@/lib/rescue-data";
import { z } from "zod";
import { toast } from "sonner";
import {
  Siren,
  MapPin,
  Loader2,
  CheckCircle2,
  Copy,
  Sparkles,
  Navigation,
  ShieldCheck,
  X,
  Camera,
  Phone,
  Coins,
  Map as MapIcon,
  ArrowRight,
} from "lucide-react";

const RescueMap = lazy(() =>
  import("@/components/rescue-map").then((m) => ({ default: m.RescueMap })),
);

const PRIORITIES = [
  {
    value: "low",
    label: "Low",
    hint: "Stable / lost",
    cls: "border-border hover:border-foreground/40",
  },
  {
    value: "medium",
    label: "Medium",
    hint: "Needs help soon",
    cls: "border-border hover:border-warning/60",
  },
  {
    value: "high",
    label: "High",
    hint: "Injured / distressed",
    cls: "border-warning/40 hover:border-warning",
  },
  {
    value: "critical",
    label: "Critical",
    hint: "Life-threatening",
    cls: "border-primary/40 hover:border-primary",
  },
] as const;

type Priority = (typeof PRIORITIES)[number]["value"];

const rescueSchema = z.object({
  species: z.string().min(1, "Please select the animal species"),
  description: z.string().trim().min(10, "Please describe the situation (at least 10 characters)"),
  location_text: z.string().trim().min(4, "Please provide street/landmark location details"),
  reporter_name: z.string().optional(),
  reporter_contact: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]),
});

const abuseSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe what you witnessed (at least 10 characters)"),
  location_text: z.string().trim().min(4, "Please provide street/landmark location details"),
});

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report Emergency — rescuenear.me" },
      {
        name: "description",
        content: "Fast anonymous animal rescue reporting with AI triage and GPS pinning.",
      },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const [loading, setLoading] = useState(false);
  const [species, setSpecies] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [manualCoords, setManualCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [duplicateCases, setDuplicateCases] = useState<
    Array<{ id: string; species: string; location_text: string; distance_km: number }>
  >([]);
  const [duplicateBypassed, setDuplicateBypassed] = useState(false);
  const [reportType, setReportType] = useState<"rescue" | "abuse">("rescue");
  const [submitted, setSubmitted] = useState<
    { kind: "rescue"; id: string; token: string } | { kind: "abuse"; id: string } | null
  >(null);

  const triage = useServerFn(triageFromPhoto);
  const analyzeAbuse = useServerFn(analyzeAbuseReportFn);
  const { loc, request, status: locStatus } = useLocation();

  const coords = manualCoords ?? (loc ? { lat: loc.lat, lng: loc.lng } : null);

  // Sync location label into input if the user hasn't typed their own yet
  useEffect(() => {
    if (loc?.label && !locationText.trim()) {
      setLocationText(loc.label);
    }
  }, [loc?.label, locationText]);

  // Clean up object URLs on change/unmount
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const clearPhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setTriageResult(null);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    if (preview) URL.revokeObjectURL(preview);

    const compressed = await compressImage(raw, { maxDim: 1600, quality: 0.82 });
    setFile(compressed);
    setPreview(URL.createObjectURL(compressed));
    setTriageResult(null);

    if (reportType === "rescue") {
      setTriaging(true);
      try {
        const dataUrl = await fileToDataUrl(compressed);
        const res = await triage({
          data: {
            photoDataUrl: dataUrl,
            notes: description.slice(0, 500) || undefined,
            speciesHint: species || undefined,
          },
        });
        if (!res.unavailable) {
          setTriageResult(res);
          if (res.species && (SPECIES as readonly string[]).includes(res.species) && !species) {
            setSpecies(res.species);
          }
          if (res.severity) setPriority(res.severity);
          if (res.condition_summary && !description.trim() && res.engine !== "rule-based") {
            setDescription(res.condition_summary);
          }
          toast.info(res.engine === "rule-based" ? "Smart Triage ready" : "AI Triage ready", {
            description: `${res.species} · ${res.severity.toUpperCase()}`,
          });
        }
      } catch (err) {
        console.error("AI Triage failed:", err);
      } finally {
        setTriaging(false);
      }
    }
  };

  const resetForm = () => {
    clearPhoto();
    setSpecies("");
    setPriority("medium");
    setDescription("");
    setLocationText(loc?.label ?? "");
    setReporterName("");
    setReporterContact("");
    setManualCoords(null);
    setDuplicateCases([]);
    setDuplicateBypassed(false);
    setShowMapPicker(false);
    setSubmitted(null);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    if (honeypot.trim()) {
      toast.error("Submission rejected.");
      return;
    }

    try {
      const lastTs = Number(localStorage.getItem("rescuenear.last_report_ts") || "0");
      if (lastTs && Date.now() - lastTs < 15_000) {
        const waitSec = Math.ceil((15_000 - (Date.now() - lastTs)) / 1000);
        toast.error(`Please wait ${waitSec}s before submitting another report.`);
        return;
      }
    } catch {
      // ignore storage errors
    }

    if (reportType === "abuse") {
      const parsed = abuseSchema.safeParse({ description, location_text: locationText });
      if (!parsed.success) {
        toast.error(parsed.error.issues[0].message);
        return;
      }
    } else {
      const parsed = rescueSchema.safeParse({
        species,
        priority,
        description,
        location_text: locationText,
        reporter_name: reporterName,
        reporter_contact: reporterContact,
      });
      if (!parsed.success) {
        toast.error(parsed.error.issues[0].message);
        return;
      }
    }

    setLoading(true);
    try {
      if (reportType === "rescue" && coords && !duplicateBypassed) {
        try {
          const { data: nearby } = await (
            supabase.rpc as unknown as (
              fn: string,
              args: Record<string, unknown>,
            ) => Promise<{
              data: Array<{
                id: string;
                species: string;
                location_text: string;
                distance_km: number;
              }> | null;
            }>
          )("find_nearby_recent_cases", {
            _species: species,
            _lat: coords.lat,
            _lng: coords.lng,
            _radius_km: 0.25,
            _minutes: 30,
          });
          if (nearby && nearby.length > 0) {
            setDuplicateCases(nearby);
            toast.warning("A similar rescue case was recently reported nearby.");
            setLoading(false);
            return;
          }
        } catch {
          // Proceed if duplicate RPC is not deployed yet
        }
      }
      let photo_path: string | null = null;
      if (file) {
        photo_path = await uploadCasePhoto(file);
        if (!photo_path) {
          toast.warning("Photo couldn't be uploaded — submitting report without photo.");
        }
      }

      const sessionId = getOrCreateReportSessionId() || crypto.randomUUID();

      if (reportType === "abuse") {
        let ai_analysis = null;
        try {
          const photoUrl = file ? await fileToDataUrl(file) : undefined;
          ai_analysis = await analyzeAbuse({
            data: { description: description.trim(), photoDataUrl: photoUrl },
          });
        } catch (err) {
          console.error("AI analysis failed:", err);
        }

        const { data: report, error } = await supabase
          .from("abuse_reports")
          .insert({
            description: description.trim(),
            location_text: locationText.trim(),
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            photo_url: photo_path,
            reporter_session_id: sessionId,
            ai_analysis,
            status: "reported",
          })
          .select("id")
          .single();

        if (error) throw error;
        try {
          localStorage.setItem("rescuenear.last_report_ts", String(Date.now()));
        } catch {
          // ignore
        }
        toast.success("Anonymous abuse report filed");
        setSubmitted({ kind: "abuse", id: report.id });
      } else {
        const reporter_token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        const { data: res, error } = await supabase
          .from("cases")
          .insert({
            species,
            description: description.trim(),
            location_text: locationText.trim(),
            reporter_name: reporterName.trim() || null,
            reporter_contact: reporterContact.trim() || null,
            reporter_token,
            priority,
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            photo_url: photo_path,
          })
          .select("id")
          .single();

        if (error) throw error;
        try {
          localStorage.setItem("rescuenear.last_report_ts", String(Date.now()));
        } catch {
          // ignore
        }
        saveRecentCaseToken({
          id: res.id,
          token: reporter_token,
          species,
          location: locationText.trim(),
          createdAt: new Date().toISOString(),
        });
        toast.success("Rescue case dispatched");
        setSubmitted({ kind: "rescue", id: res.id, token: reporter_token });
      }
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof Error ? err.message : "Could not submit report. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl py-10 sm:py-16">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 text-center">
          <div className="mx-auto mb-5 h-16 w-16 rounded-full bg-success/10 border border-success/30 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {submitted.kind === "abuse" ? "Abuse Report Filed" : "Rescue Case Dispatched"}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground max-w-md mx-auto">
            {submitted.kind === "abuse"
              ? "Your anonymous report is queued for peer review by verified volunteers. Once verified, 100 RescueCoins will be credited to your browser session."
              : "Nearby responders can now see this case in Live Ops. Save your private tracking code below to follow live updates."}
          </p>

          {submitted.kind === "rescue" ? (
            <div className="mt-6 p-4 rounded-xl border border-border bg-secondary/40 text-left">
              <div className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground mb-2">
                Private Tracking Code (saved to this device)
              </div>
              <div className="flex items-center justify-between gap-3 bg-background px-3 py-2.5 rounded-lg border border-border">
                <code className="text-sm font-mono font-semibold break-all select-all">
                  {submitted.token}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(submitted.token);
                    toast.success("Tracking code copied");
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border border-border hover:bg-secondary transition-colors"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 p-4 rounded-xl border border-border bg-secondary/40 text-left">
              <div className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground mb-1">
                Report Reference ID
              </div>
              <code className="text-xs font-mono text-muted-foreground break-all">
                {submitted.id}
              </code>
            </div>
          )}

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            {submitted.kind === "rescue" ? (
              <>
                <Link
                  to="/track"
                  search={{ token: submitted.token }}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 h-11 text-sm font-semibold hover:brightness-110 transition-all"
                >
                  Track Live Status <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/ngos"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background hover:bg-secondary px-4 h-11 text-sm font-medium transition-colors"
                >
                  <Phone className="w-4 h-4 text-primary" /> Call Nearest NGO
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/rewards"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 h-11 text-sm font-semibold hover:brightness-110 transition-all"
                >
                  <Coins className="w-4 h-4" /> Check Rewards Balance
                </Link>
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background hover:bg-secondary px-4 h-11 text-sm font-medium transition-colors"
                >
                  File Another Report
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={resetForm}
            className="mt-4 text-xs text-muted-foreground hover:text-foreground underline underline-offset-4"
          >
            Submit another report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl pb-12">
      {/* Masthead */}
      <div className="border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="eyebrow flex items-center gap-2">
            <span className="grid h-5 w-5 place-items-center rounded bg-primary text-primary-foreground">
              <Siren className="h-3 w-3" />
            </span>
            Emergency Portal · Under 1 minute
          </div>
          <div
            className="inline-flex border border-border p-1 rounded-lg bg-secondary/50"
            role="tablist"
            aria-label="Report type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={reportType === "rescue"}
              onClick={() => setReportType("rescue")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                reportType === "rescue"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Rescue Emergency
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reportType === "abuse"}
              onClick={() => setReportType("abuse")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                reportType === "abuse"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Anonymous Abuse
            </button>
          </div>
        </div>

        <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
          {reportType === "rescue"
            ? "Report an injured or stranded animal"
            : "Report animal abuse anonymously"}
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          {reportType === "rescue"
            ? "No account required. Upload a photo to auto-fill species & urgency, and share your location."
            : "Your identity stays private. Verified volunteers review reports and credit 100 RescueCoins to your session."}
        </p>
      </div>

      <form
        onSubmit={submit}
        className={`mt-6 border ${reportType === "abuse" ? "border-primary/50" : "border-border"} rounded-xl bg-card p-5 sm:p-6 space-y-6 transition-colors`}
      >
        {reportType === "abuse" && (
          <div className="rounded-lg bg-primary/8 border border-primary/25 p-3.5 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-foreground/90 leading-relaxed">
              <strong className="text-primary">Anonymous Mode Active:</strong> No name or phone
              number is collected. Your local session ID tracks verification &amp; RescueCoin
              rewards.
            </div>
          </div>
        )}

        {/* 1. Photo Upload */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-foreground">
              Photo Evidence{" "}
              <span className="text-muted-foreground font-normal">(optional, recommended)</span>
            </label>
            {preview && (
              <button
                type="button"
                onClick={clearPhoto}
                className="text-xs text-muted-foreground hover:text-destructive inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Remove photo
              </button>
            )}
          </div>
          <div className="relative group border border-dashed border-border hover:border-primary/60 rounded-xl overflow-hidden aspect-[16/9] max-h-64 w-full bg-secondary/30 flex items-center justify-center transition-colors">
            {preview ? (
              <img src={preview} alt="Uploaded preview" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-6">
                <div className="h-11 w-11 bg-background rounded-full flex items-center justify-center mx-auto mb-2.5 border border-border group-hover:border-primary/50 transition-colors">
                  <Camera className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <p className="text-sm font-medium">Tap to snap or upload a photo</p>
                {reportType === "rescue" && (
                  <p className="text-xs text-primary mt-1 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Smart triage auto-suggests urgency &amp;
                    first-aid tips
                  </p>
                )}
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFile}
              aria-label="Upload animal photo"
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            {triaging && (
              <div className="absolute inset-0 bg-background/85 backdrop-blur-xs flex flex-col items-center justify-center">
                <Loader2 className="h-7 w-7 text-primary animate-spin mb-2" />
                <p className="text-xs font-mono uppercase tracking-widest">
                  Analyzing photo with AI…
                </p>
              </div>
            )}
          </div>

          {triageResult && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />{" "}
                  {triageResult.engine === "rule-based"
                    ? "Smart Triage Guidance"
                    : "AI Triage Assessment"}
                </span>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-primary/15 text-primary">
                  {triageResult.species} · {triageResult.severity}
                </span>
              </div>
              {triageResult.suggested_actions.length > 0 && (
                <ul className="text-xs text-foreground/90 space-y-1 list-disc pl-4">
                  {triageResult.suggested_actions.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* 2. Species & Priority (Rescue only) */}
        {reportType === "rescue" && (
          <>
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground block">
                Animal Species <span className="text-primary">*</span>
              </label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Animal species">
                {SPECIES.map((s) => {
                  const active = species === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSpecies(s)}
                      className={`px-3.5 h-9 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border hover:border-foreground/40 hover:bg-secondary"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground block">Urgency Level</label>
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                role="radiogroup"
                aria-label="Urgency level"
              >
                {PRIORITIES.map((p) => {
                  const active = priority === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPriority(p.value)}
                      className={`text-left p-2.5 rounded-lg border transition-all ${
                        active
                          ? p.value === "critical"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-secondary border-foreground text-foreground ring-1 ring-foreground/20"
                          : `bg-background ${p.cls}`
                      }`}
                    >
                      <div className="text-xs font-semibold">{p.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${active && p.value === "critical" ? "text-primary-foreground/85" : "text-muted-foreground"}`}
                      >
                        {p.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* 3. Description */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="report-desc" className="text-xs font-medium text-foreground">
              Situation Details <span className="text-primary">*</span>
            </label>
            {reportType === "rescue" && description.trim().length >= 6 && (
              <button
                type="button"
                onClick={() => {
                  const res = ruleBasedTriage(description, species || undefined);
                  setTriageResult(res);
                  if (!species && res.species !== "Other") setSpecies(res.species);
                  setPriority(res.severity);
                  toast.info("Urgency & first-aid updated", {
                    description: `${res.species} · ${res.severity.toUpperCase()}`,
                  });
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Sparkles className="w-3 h-3" /> Auto-detect urgency &amp; steps
              </button>
            )}
          </div>
          <textarea
            id="report-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={reportType === "abuse" ? 5 : 3}
            placeholder={
              reportType === "abuse"
                ? "Describe what you witnessed, how often it occurs, and any identifying details..."
                : "Describe visible injuries, bleeding, consciousness, or traffic hazards..."
            }
            className="w-full bg-background border border-border rounded-lg p-3 text-sm focus:border-primary/60 outline-none resize-y"
          />
        </div>

        {/* 4. Location */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="report-loc" className="text-xs font-medium text-foreground">
              Exact Location / Landmark <span className="text-primary">*</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={request}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
              >
                <Navigation className="w-3 h-3" />
                {locStatus === "loading" ? "Locating…" : loc ? "Refresh GPS" : "Use my GPS"}
              </button>
              <button
                type="button"
                onClick={() => setShowMapPicker((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <MapIcon className="w-3 h-3" /> {showMapPicker ? "Hide map" : "Pin on map"}
              </button>
            </div>
          </div>

          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              id="report-loc"
              required
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Nearest landmark, street name, sector, city…"
              className="w-full bg-background border border-border rounded-lg pl-9 pr-3 h-10 text-sm focus:border-primary/60 outline-none"
            />
          </div>

          {coords && (
            <p className="text-xs text-success flex items-center gap-1.5">
              <Navigation className="h-3 w-3" />
              GPS pinned ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
            </p>
          )}

          {showMapPicker && (
            <div className="pt-2 space-y-1.5">
              <p className="text-xs text-muted-foreground">
                Tap anywhere on the map to adjust the exact rescue pin:
              </p>
              <Suspense fallback={<div className="h-[220px] rounded-lg skeleton" />}>
                <RescueMap value={coords} onChange={(c) => setManualCoords(c)} height={220} />
              </Suspense>
            </div>
          )}
        </div>

        {/* 5. Optional Contact (Rescue only) */}
        {reportType === "rescue" && (
          <div className="grid sm:grid-cols-2 gap-4 pt-1 border-t border-border">
            <div className="space-y-1.5">
              <label htmlFor="rep-name" className="text-xs font-medium text-muted-foreground block">
                Your Name (optional)
              </label>
              <input
                id="rep-name"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Stay anonymous or leave name"
                className="w-full bg-background border border-border rounded-lg px-3 h-10 text-sm focus:border-primary/60 outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="rep-phone"
                className="text-xs font-medium text-muted-foreground block"
              >
                Phone for Rescuer Callbacks (optional)
              </label>
              <input
                id="rep-phone"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="+91 98…"
                className="w-full bg-background border border-border rounded-lg px-3 h-10 text-sm focus:border-primary/60 outline-none"
              />
            </div>
          </div>
        )}

        {/* Honeypot anti-spam field */}
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {duplicateCases.length > 0 && !duplicateBypassed && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 space-y-2.5">
            <div className="text-xs font-semibold text-warning">
              Possible duplicate report nearby ({duplicateCases.length} open within 250m)
            </div>
            <div className="space-y-1.5">
              {duplicateCases.map((d) => (
                <Link
                  key={d.id}
                  to="/cases/$id"
                  params={{ id: d.id }}
                  className="block rounded-lg border border-border bg-card px-3 py-2 text-xs hover:border-primary/50"
                >
                  <span className="font-semibold">{d.species}</span> · {d.location_text}{" "}
                  <span className="font-mono text-muted-foreground">
                    ({Math.round(d.distance_km * 1000)}m away)
                  </span>
                </Link>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setDuplicateBypassed(true)}
              className="text-xs font-medium text-foreground underline underline-offset-4"
            >
              This is a different animal — submit anyway
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-primary-foreground h-12 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60 transition-all shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--color-primary)_55%,transparent)]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
            </>
          ) : reportType === "abuse" ? (
            <>
              <ShieldCheck className="h-4 w-4" /> Submit Anonymous Abuse Report
            </>
          ) : (
            <>
              <Siren className="h-4 w-4" /> Dispatch Rescue Report
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
        If the animal is in immediate traffic danger and it is safe for you, place a visual marker
        nearby or check{" "}
        <Link to="/first-aid" className="text-primary hover:underline">
          First Aid
        </Link>{" "}
        while waiting.
      </div>
    </div>
  );
}
