import { PageHeader } from "@/components/page-header";
import { SignedPhoto } from "@/components/signed-photo";
import { CaseTimeline } from "@/components/case-timeline";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getRecentCaseTokens, type RecentCaseToken } from "@/lib/recent-tokens";
import { toast } from "sonner";
import { z } from "zod";
import { formatDistanceToNow } from "date-fns";
import {
  Search,
  AlertCircle,
  Clock,
  Loader2,
  CheckCircle2,
  MapPin,
  Radio,
  ArrowRight,
  ExternalLink,
  History,
} from "lucide-react";

const STATUS: Record<string, { label: string; step: number; badge: string }> = {
  reported: { label: "Reported", step: 1, badge: "bg-primary/10 text-primary border-primary/30" },
  assigned: { label: "Assigned", step: 2, badge: "bg-warning/10 text-warning border-warning/30" },
  in_progress: {
    label: "In progress",
    step: 3,
    badge: "bg-warning/15 text-warning border-warning/40",
  },
  rescued: { label: "Rescued", step: 4, badge: "bg-success/15 text-success border-success/40" },
  closed: { label: "Closed", step: 4, badge: "bg-muted text-muted-foreground border-border" },
  cancelled: { label: "Cancelled", step: 0, badge: "bg-muted text-muted-foreground border-border" },
};

const searchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/track")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Track a case — rescuenear.me" },
      {
        name: "description",
        content: "Enter your private tracking code to see live status updates on a rescue case.",
      },
    ],
  }),
  component: Track,
});

type TrackedCase = {
  id: string;
  species: string;
  description: string;
  location_text: string;
  latitude: number | null;
  longitude: number | null;
  photo_url: string | null;
  status: string;
  priority: string;
  created_at: string;
};

type CaseUpdateRow = {
  id: string;
  message: string;
  new_status: string | null;
  author_name: string | null;
  created_at: string;
};

function Track() {
  const { token: urlToken } = Route.useSearch();
  const [token, setToken] = useState(urlToken ?? "");
  const [caseData, setCaseData] = useState<TrackedCase | null>(null);
  const [updates, setUpdates] = useState<CaseUpdateRow[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recentTokens, setRecentTokens] = useState<RecentCaseToken[]>([]);

  useEffect(() => {
    setRecentTokens(getRecentCaseTokens());
  }, []);

  const performLookup = useCallback(async (rawToken: string) => {
    const clean = rawToken.trim();
    if (!clean) {
      toast.error("Enter a tracking code");
      return;
    }
    setLoading(true);
    setNotFound(false);
    setCaseData(null);
    setUpdates([]);
    try {
      const { data, error } = await supabase.rpc("get_case_by_token", { _token: clean });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) {
        setNotFound(true);
        return;
      }
      setCaseData(row);
      const { data: u } = await supabase
        .from("case_updates")
        .select("*")
        .eq("case_id", row.id)
        .order("created_at", { ascending: false });
      setUpdates(u ?? []);
    } catch {
      toast.error("Lookup failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-lookup if navigated here with ?token=...
  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      performLookup(urlToken);
    }
  }, [urlToken, performLookup]);

  useEffect(() => {
    if (!caseData?.id) return;
    const id = caseData.id;
    const channel = supabase
      .channel(`track-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "cases", filter: `id=eq.${id}` },
        (payload) => {
          const next = payload.new as Partial<TrackedCase>;
          setCaseData((c) => (c ? { ...c, ...next } : c));
          if (next.status) {
            toast.info(`Status updated: ${next.status.replace("_", " ")}`);
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "case_updates", filter: `case_id=eq.${id}` },
        (payload) => {
          setUpdates((prev) => [payload.new as CaseUpdateRow, ...prev]);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [caseData?.id]);

  const info = caseData ? (STATUS[caseData.status] ?? STATUS.reported) : null;

  return (
    <div className="max-w-2xl mx-auto w-full pb-12">
      <PageHeader
        eyebrow={
          <>
            <Radio className="w-3.5 h-3.5 text-primary" /> Live Tracking
          </>
        }
        title="Track a case"
        description="Enter your private tracking code. Updates appear automatically as volunteers respond."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(token);
        }}
        className="mt-6 flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste your tracking code…"
            aria-label="Tracking code"
            className="w-full h-11 rounded-lg border border-border bg-card pl-10 pr-3 font-mono text-sm focus:border-primary/60 outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-5 h-11 rounded-lg text-sm font-semibold hover:brightness-110 disabled:opacity-50 transition-all"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Look up
        </button>
      </form>

      {/* Saved recent codes on this device */}
      {recentTokens.length > 0 && !caseData && (
        <div className="mt-5 rounded-xl border border-border bg-card p-4">
          <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2.5">
            <History className="w-3.5 h-3.5 text-primary" /> Recent reports from this device
          </div>
          <div className="space-y-2">
            {recentTokens.map((item) => (
              <button
                key={item.token}
                type="button"
                onClick={() => {
                  setToken(item.token);
                  performLookup(item.token);
                }}
                className="w-full text-left rounded-lg border border-border hover:border-primary/40 hover:bg-secondary/50 px-3 py-2 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">
                    {item.species} ·{" "}
                    <span className="text-muted-foreground font-normal">{item.location}</span>
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground">
                    {item.token} ·{" "}
                    {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="mt-8 rounded-xl border border-border bg-card p-6 space-y-3">
          <div className="skeleton h-5 w-32" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      )}

      {notFound && (
        <div className="mt-8 rounded-xl border border-dashed border-border bg-card p-8 text-center flex flex-col items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-secondary flex items-center justify-center text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-lg font-semibold">Case not found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Double-check your tracking code and try again. Anonymous abuse reports do not use case
              tracking codes.
            </p>
          </div>
        </div>
      )}

      {caseData && info && (
        <div className="mt-8 space-y-6">
          {/* Progress stepper */}
          {info.step > 0 && (
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { n: 1, label: "Reported" },
                  { n: 2, label: "Assigned" },
                  { n: 3, label: "In Progress" },
                  { n: 4, label: "Rescued" },
                ].map((s) => {
                  const done = info.step >= s.n;
                  return (
                    <div key={s.n} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${done ? "bg-primary" : "bg-secondary"}`}
                      />
                      <div
                        className={`text-[11px] font-medium ${done ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        {s.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <article className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-secondary text-foreground">
                  {caseData.species}
                </span>
                <span className="text-xs font-mono uppercase text-muted-foreground">
                  {caseData.priority} priority
                </span>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-xs font-medium border inline-flex items-center gap-1.5 ${info.badge}`}
              >
                {info.step === 4 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {info.label}
              </span>
            </div>

            {caseData.photo_url && (
              <div className="mt-4">
                <SignedPhoto
                  path={caseData.photo_url}
                  alt={`${caseData.species} rescue case`}
                  className="w-full max-h-72 object-cover rounded-lg border border-border"
                />
              </div>
            )}

            <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap">
              {caseData.description}
            </p>

            <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary" /> {caseData.location_text}
              </span>
              {caseData.latitude != null && caseData.longitude != null && (
                <a
                  href={`https://www.google.com/maps?q=${caseData.latitude},${caseData.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                >
                  Open in Maps <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="mt-1.5 text-xs text-muted-foreground">
              Opened {new Date(caseData.created_at).toLocaleString()}
            </div>
          </article>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Radio className="w-4 h-4 text-primary animate-pulse" /> Live timeline
            </h2>
            <div className="mt-4">
              <CaseTimeline updates={updates} />
            </div>
          </section>

          <div className="rounded-xl border border-dashed border-border p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              Need to file another emergency report?
            </span>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-secondary transition-colors"
            >
              New report <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
