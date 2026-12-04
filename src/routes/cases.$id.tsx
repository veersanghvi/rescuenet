import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow, format } from "date-fns";
import { MapPin, ArrowLeft, KeyRound, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { getSignedPhotoUrl } from "@/lib/photos";
import { z } from "zod";

const CASE_PUBLIC_COLS = "id, species, description, location_text, latitude, longitude, photo_url, status, priority, created_at, updated_at";

const caseQuery = (id: string) => queryOptions({
  queryKey: ["case", id],
  queryFn: async () => {
    const [c, u] = await Promise.all([
      supabase.from("cases").select(CASE_PUBLIC_COLS).eq("id", id).maybeSingle(),
      supabase.from("case_updates").select("*").eq("case_id", id).order("created_at", { ascending: false }),
    ]);
    if (c.error) throw c.error;
    if (!c.data) throw new Error("not found");
    return { case: c.data as any, updates: u.data ?? [] };
  },
});

const searchSchema = z.object({ token: z.string().optional() });

export const Route = createFileRoute("/cases/$id")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Rescue case — Rescuenet" },
      { name: "description", content: "Live status and updates for this animal rescue case." },
    ],
  }),
  loader: ({ context, params }) => { context.queryClient.ensureQueryData(caseQuery(params.id)); },
  component: CaseDetail,
});

function CaseDetail() {
  const { id } = Route.useParams();
  const { token } = Route.useSearch();
  const { data } = useSuspenseQuery(caseQuery(id));
  const qc = useQueryClient();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reporterInfo, setReporterInfo] = useState<{ reporter_name: string | null; reporter_contact: string | null } | null>(null);
  const [isReporter, setIsReporter] = useState(false);

  useEffect(() => {
    if (data.case.photo_url) getSignedPhotoUrl(data.case.photo_url).then(setPhotoUrl);
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      if (r?.some(x => x.role === "admin")) setRole("admin");
      else if (r?.some(x => x.role === "volunteer")) setRole("volunteer");
      else setRole("user");
      // Volunteers/admins can fetch reporter fields directly
      const { data: rows } = await supabase.rpc("get_case_contact", { _case_id: id });
      const full = Array.isArray(rows) ? rows[0] : null;
      if (full) setReporterInfo({ reporter_name: full.reporter_name, reporter_contact: full.reporter_contact });
    });
    // Reporter token flow: verify token via RPC and unlock reporter info
    if (token) {
      supabase.rpc("get_case_by_token", { _token: token }).then(({ data: rows }) => {
        const row = Array.isArray(rows) ? rows[0] : rows;
        if (row && row.id === id) {
          setIsReporter(true);
          setReporterInfo({ reporter_name: row.reporter_name, reporter_contact: row.reporter_contact });
        }
      });
    }
  }, [data.case.photo_url, id, token]);

  const canManage = role === "admin" || role === "volunteer";

  const addUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const message = String(fd.get("message") || "").trim();
    const new_status = String(fd.get("status") || "");
    if (!message) return toast.error("Add a message");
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
    if (error) return toast.error(error.message);
    if (st) {
      await supabase.from("cases").update({ status: st }).eq("id", id);
    }
    (e.target as HTMLFormElement).reset();
    toast.success("Update posted");
    qc.invalidateQueries({ queryKey: ["case", id] });
  };

  const copyToken = () => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const c = data.case;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/cases" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All cases
      </Link>

      {isReporter && token && (
        <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <KeyRound className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">Your tracking token</div>
              <div className="mt-1 font-mono text-sm truncate">{token}</div>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={copyToken}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr,320px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-primary text-primary-foreground">{c.species}</Badge>
            <Badge variant="outline">{c.status.replace("_", " ")}</Badge>
            <Badge variant="outline" className={c.priority === "critical" ? "bg-primary text-primary-foreground" : ""}>{c.priority}</Badge>
          </div>
          <h1 className="mt-3 font-display text-2xl md:text-3xl">{c.species} rescue</h1>
          <p className="mt-3 text-foreground/90 whitespace-pre-wrap">{c.description}</p>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" /> {c.location_text}
            {c.latitude != null && c.longitude != null && (
              <a
                target="_blank" rel="noopener noreferrer"
                href={`https://www.google.com/maps?q=${c.latitude},${c.longitude}`}
                className="text-primary hover:underline"
              >Open in maps</a>
            )}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Reported {format(new Date(c.created_at), "PPp")}</div>

          {photoUrl && (
            <img src={photoUrl} alt="rescue" className="mt-6 w-full max-h-96 object-cover rounded-lg border border-border" />
          )}

          <h2 className="mt-8 font-display text-xl">Updates</h2>
          {canManage && (
            <form onSubmit={addUpdate} className="mt-3 space-y-3 rounded-lg border border-border bg-card p-4">
              <Textarea name="message" placeholder="Post an update…" required rows={2} />
              <div className="flex gap-2">
                <Select name="status">
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="Change status (optional)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="assigned">Assigned</SelectItem>
                    <SelectItem value="in_progress">In progress</SelectItem>
                    <SelectItem value="rescued">Rescued</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="submit" className="bg-primary text-primary-foreground">Post update</Button>
              </div>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {data.updates.length === 0 && <p className="text-sm text-muted-foreground">No updates yet.</p>}
            {data.updates.map(u => (
              <div key={u.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{u.author_name ?? "Anonymous"}</span>
                  <span>{formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}</span>
                </div>
                <p className="mt-1 text-sm">{u.message}</p>
                {u.new_status && <Badge variant="outline" className="mt-2">→ {u.new_status.replace("_", " ")}</Badge>}
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          {reporterInfo && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reporter</div>
              <div className="mt-2 text-sm">{reporterInfo.reporter_name || "Anonymous"}</div>
              {reporterInfo.reporter_contact && <div className="text-xs text-muted-foreground">{reporterInfo.reporter_contact}</div>}
            </div>
          )}
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Need to help?</div>
            <p className="mt-2 text-sm">Sign in as a volunteer to be assigned to nearby cases.</p>
            <Link to="/auth" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">Sign in →</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
