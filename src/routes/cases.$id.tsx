import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SignedPhoto } from "@/components/signed-photo";
import { CaseTimeline } from "@/components/case-timeline";
import { format } from "date-fns";
import {
  MapPin,
  ArrowLeft,
  KeyRound,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Radio,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const CASE_PUBLIC_COLS =
  "id, species, description, location_text, latitude, longitude, photo_url, status, priority, created_at, updated_at";

const caseQuery = (id: string) =>
  queryOptions({
    queryKey: ["case", id],
    queryFn: async () => {
      const [c, u] = await Promise.all([
        supabase.from("cases").select(CASE_PUBLIC_COLS).eq("id", id).maybeSingle(),
        supabase
          .from("case_updates")
          .select("*")
          .eq("case_id", id)
          .order("created_at", { ascending: false }),
      ]);
      if (c.error) throw c.error;
      if (!c.data) throw new Error("Case not found");
      return { case: c.data, updates: u.data ?? [] };
    },
  });

const searchSchema = z.object({ token: z.string().optional() });

export const Route = createFileRoute("/cases/$id")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Rescue case — rescuenear.me" },
      { name: "description", content: "Live status and updates for this animal rescue case." },
    ],
  }),
  loader: ({ context, params }) => {
    context.queryClient.ensureQueryData(caseQuery(params.id));
  },
  component: CaseDetail,
});

function CaseDetail() {
  const { id } = Route.useParams();
  const { token } = Route.useSearch();
  const { data } = useSuspenseQuery(caseQuery(id));
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [posting, setPosting] = useState(false);
  const [reporterInfo, setReporterInfo] = useState<{
    reporter_name: string | null;
    reporter_contact: string | null;
  } | null>(null);
  const [isReporter, setIsReporter] = useState(false);
  const [nearbyNgos, setNearbyNgos] = useState<
    Array<{ id: string; name: string; city: string; phone: string | null; distance_km: number }>
  >([]);

  useEffect(() => {
    if (data.case.latitude != null && data.case.longitude != null) {
      supabase
        .rpc("nearby_ngos", {
          _lat: data.case.latitude,
          _lng: data.case.longitude,
          _radius_km: 35,
          _species: data.case.species,
        })
        .then(async ({ data: matched }) => {
          if (matched && matched.length > 0) {
            setNearbyNgos(matched.slice(0, 3));
            return;
          }
          const { data: anySpecies } = await supabase.rpc("nearby_ngos", {
            _lat: data.case.latitude!,
            _lng: data.case.longitude!,
            _radius_km: 35,
          });
          if (anySpecies) setNearbyNgos(anySpecies.slice(0, 3));
        });
    }
  }, [data.case.latitude, data.case.longitude, data.case.species]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      const isAdmin = r?.some((x) => x.role === "admin");
      const isVol = r?.some((x) => x.role === "volunteer");
      const resolved = isAdmin ? "admin" : isVol ? "volunteer" : "user";
      setRole(resolved);

      if (resolved === "admin" || resolved === "volunteer") {
        const { data: rows } = await supabase.rpc("get_case_contact", { _case_id: id });
        const full = Array.isArray(rows) ? rows[0] : null;
        if (full)
          setReporterInfo({
            reporter_name: full.reporter_name,
            reporter_contact: full.reporter_contact,
          });
      }
    });

    if (token) {
      supabase.rpc("get_case_by_token", { _token: token }).then(({ data: rows }) => {
        const row = Array.isArray(rows) ? rows[0] : rows;
        if (row && row.id === id) {
          setIsReporter(true);
          setReporterInfo({
            reporter_name: row.reporter_name,
            reporter_contact: row.reporter_contact,
          });
        }
      });
    }
  }, [id, token]);

  useEffect(() => {
    const channel = supabase
      .channel(`case-detail-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cases", filter: `id=eq.${id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["case", id] });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "case_updates", filter: `case_id=eq.${id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["case", id] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, qc]);

  const canManage = role === "admin" || role === "volunteer";

  const addUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const message = String(fd.get("message") || "").trim();
    const new_status = String(fd.get("status") || "");
    if (!message) {
      toast.error("Add a message");
      return;
    }
    setPosting(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      type Status = "reported" | "assigned" | "in_progress" | "rescued" | "closed" | "cancelled";
      const st = new_status ? (new_status as Status) : null;
      const { error } = await supabase.from("case_updates").insert({
        case_id: id,
        message,
        new_status: st,
        author_id: u.user?.id,
        author_name: u.user?.email ?? null,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (st) {
        await supabase.from("cases").update({ status: st }).eq("id", id);
      }
      form.reset();
      toast.success("Update posted");
      qc.invalidateQueries({ queryKey: ["case", id] });
    } finally {
      setPosting(false);
    }
  };

  const copyToken = () => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const c = data.case;

  return (
    <div className="mx-auto max-w-4xl w-full pb-12">
      <Link
        to="/cases"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All cases
      </Link>

      {isReporter && token && (
        <div className="mt-4 rounded-xl border border-primary/40 bg-primary/5 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Your tracking token
              </div>
              <div className="mt-0.5 font-mono text-sm truncate">{token}</div>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={copyToken}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">{c.species}</Badge>
              <Badge variant="outline">{c.status.replace("_", " ")}</Badge>
              <Badge
                variant="outline"
                className={c.priority === "critical" ? "border-primary/40 text-primary" : ""}
              >
                {c.priority} priority
              </Badge>
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
              {c.species} rescue
            </h1>
            <p className="mt-3 text-sm sm:text-base text-foreground/90 whitespace-pre-wrap leading-relaxed">
              {c.description}
            </p>
            <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-primary shrink-0" /> {c.location_text}
              </span>
              {c.latitude != null && c.longitude != null && (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Open in maps <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="mt-1.5 text-xs text-muted-foreground">
              Reported {format(new Date(c.created_at), "PPp")}
            </div>

            {c.photo_url && (
              <div className="mt-5">
                <SignedPhoto
                  path={c.photo_url}
                  alt={`${c.species} rescue`}
                  className="w-full max-h-96 object-cover rounded-lg border border-border"
                />
              </div>
            )}
          </div>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Radio className="w-4 h-4 text-primary animate-pulse" /> Updates
            </h2>

            {canManage && (
              <form
                onSubmit={addUpdate}
                className="mt-4 space-y-3 rounded-lg border border-border bg-secondary/30 p-4"
              >
                <Textarea
                  name="message"
                  placeholder="Post a progress update for the reporter…"
                  required
                  rows={2}
                />
                <div className="flex flex-wrap gap-2">
                  <Select name="status">
                    <SelectTrigger className="w-[190px]">
                      <SelectValue placeholder="Change status (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="in_progress">In progress</SelectItem>
                      <SelectItem value="rescued">Rescued</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="submit"
                    disabled={posting}
                    className="bg-primary text-primary-foreground"
                  >
                    {posting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
                    Post update
                  </Button>
                </div>
              </form>
            )}

            <div className="mt-5">
              <CaseTimeline updates={data.updates} />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          {nearbyNgos.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Nearest Rescue NGOs
              </div>
              <ul className="space-y-2.5">
                {nearbyNgos.map((n) => (
                  <li
                    key={n.id}
                    className="border-b border-border last:border-b-0 pb-2.5 last:pb-0"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium truncate">{n.name}</span>
                      <span className="font-mono text-[11px] text-primary shrink-0">
                        {n.distance_km.toFixed(1)} km
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">{n.city}</div>
                    {n.phone && (
                      <a
                        href={`tel:${n.phone}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Phone className="w-3 h-3" /> {n.phone}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {reporterInfo && (
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Reporter
              </div>
              <div className="mt-2 text-sm font-medium">
                {reporterInfo.reporter_name || "Anonymous"}
              </div>
              {reporterInfo.reporter_contact && (
                <a
                  href={`tel:${reporterInfo.reporter_contact}`}
                  className="text-xs text-primary hover:underline mt-0.5 inline-block"
                >
                  {reporterInfo.reporter_contact}
                </a>
              )}
            </div>
          )}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Want to assist?
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in as a verified volunteer to claim nearby cases and post live rescue updates.
            </p>
            <Link
              to="/auth"
              className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
            >
              Volunteer sign in →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
