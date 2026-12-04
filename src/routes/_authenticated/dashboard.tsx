import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, lazy, Suspense, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SignedPhoto } from "@/components/signed-photo";
import { OpsAnalytics } from "@/components/ops-analytics";
import { SPECIES } from "@/lib/rescue-data";
import { toast } from "sonner";
import {
  LogOut,
  Plus,
  ShieldAlert,
  MapPin,
  Radio,
  List as ListIcon,
  Map as MapIcon,
  HandHelping,
  ShieldCheck,
  AlertTriangle,
  Search,
  X,
  Camera,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const MultiMap = lazy(() =>
  import("@/components/rescue-map").then((m) => ({ default: m.MultiMap })),
);

type Role = "admin" | "volunteer" | "user";
type CaseRow = {
  id: string;
  species: string;
  description: string;
  location_text: string;
  status: string;
  priority: string;
  created_at: string;
  latitude: number | null;
  longitude: number | null;
  assigned_to: string | null;
  photo_url: string | null;
};

type AbuseAnalysis = {
  summary?: string;
  ai_confidence?: number;
  indicators?: string[];
};

type AbuseReportRow = {
  id: string;
  description: string;
  location_text: string;
  photo_url: string | null;
  status: "reported" | "under_review" | "verified" | "rejected";
  ai_analysis: AbuseAnalysis | null;
  created_at: string;
  reporter_session_id: string;
  reviewer_notes?: string | null;
};

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Live ops — rescuenear.me" }] }),
  component: Dashboard,
});

const STATUS_ORDER = [
  "reported",
  "assigned",
  "in_progress",
  "rescued",
  "closed",
  "cancelled",
] as const;
type Status = (typeof STATUS_ORDER)[number];

function Dashboard() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<Role | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [abuseReports, setAbuseReports] = useState<AbuseReportRow[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [pulseIds, setPulseIds] = useState<Set<string>>(new Set());
  const [ngoOpen, setNgoOpen] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"open" | "mine" | "all">("open");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | "critical" | "high" | "medium" | "low"
  >("all");
  const [abuseStatusFilter, setAbuseStatusFilter] = useState<
    "all" | "reported" | "verified" | "rejected"
  >("reported");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      setEmail(u.user.email ?? "");
      setUserId(u.user.id);
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      const roles = new Set(r?.map((x) => x.role));
      const resolvedRole: Role = roles.has("admin")
        ? "admin"
        : roles.has("volunteer")
          ? "volunteer"
          : "user";
      setRole(resolvedRole);

      const { data: c } = await supabase
        .from("cases")
        .select(
          "id,species,description,location_text,status,priority,created_at,latitude,longitude,assigned_to,photo_url",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      setCases((c as CaseRow[]) ?? []);

      if (resolvedRole === "admin" || resolvedRole === "volunteer") {
        const { data: ar } = await supabase
          .from("abuse_reports")
          .select("*")
          .order("created_at", { ascending: false });
        setAbuseReports((ar as AbuseReportRow[]) ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime feed
  useEffect(() => {
    const channel = supabase
      .channel("dashboard-cases")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (payload) => {
        setCases((prev) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as CaseRow;
            setPulseIds((s) => {
              const n = new Set(s);
              n.add(row.id);
              return n;
            });
            setTimeout(() => {
              setPulseIds((s) => {
                const n = new Set(s);
                n.delete(row.id);
                return n;
              });
            }, 5000);
            toast(`New ${row.priority} case: ${row.species}`, {
              description: row.description.slice(0, 80),
            });
            return [row, ...prev.filter((c) => c.id !== row.id)];
          }
          if (payload.eventType === "UPDATE") {
            const row = payload.new as CaseRow;
            return prev.map((c) => (c.id === row.id ? { ...c, ...row } : c));
          }
          if (payload.eventType === "DELETE") {
            const row = payload.old as { id: string };
            return prev.filter((c) => c.id !== row.id);
          }
          return prev;
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  const claimVolunteer = async () => {
    if (!userId) return;
    const { error } = await supabase
      .from("user_roles")
      .insert({ user_id: userId, role: "volunteer" });
    if (error)
      return toast.error("Only an admin can grant volunteer roles. Ask a rescuenear.me admin.");
    toast.success("Volunteer role added");
    load();
  };

  const claimCase = async (id: string) => {
    if (!userId) return;
    const { error } = await supabase
      .from("cases")
      .update({ assigned_to: userId, status: "assigned" })
      .eq("id", id);
    if (error) return toast.error(error.message);
    await supabase.from("case_updates").insert({
      case_id: id,
      message: `Claimed by ${email}`,
      new_status: "assigned",
      author_id: userId,
      author_name: email,
    });
    toast.success("Case claimed");
  };

  const quickStatus = async (id: string, s: Status) => {
    if (!userId) return;
    const { error } = await supabase.from("cases").update({ status: s }).eq("id", id);
    if (error) return toast.error(error.message);
    await supabase.from("case_updates").insert({
      case_id: id,
      message: `Status → ${s.replace("_", " ")}`,
      new_status: s,
      author_id: userId,
      author_name: email,
    });
    toast.success(`Updated to ${s.replace("_", " ")}`);
  };

  const addNgo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const species_support = String(fd.get("species_support") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const { error } = await supabase.from("ngos").insert({
      name: String(fd.get("name")),
      description: String(fd.get("description") || "") || null,
      city: String(fd.get("city")),
      address: String(fd.get("address") || "") || null,
      phone: String(fd.get("phone") || "") || null,
      email: String(fd.get("email") || "") || null,
      website: String(fd.get("website") || "") || null,
      hours: String(fd.get("hours") || "") || null,
      species_support,
    });
    if (error) return toast.error(error.message);
    toast.success("NGO added to directory");
    setNgoOpen(false);
  };

  const verifyAbuse = async (id: string) => {
    if (!userId) return;
    const { error } = await supabase.rpc("verify_abuse_report", {
      report_id: id,
      volunteer_id: userId,
      notes: reviewNotes[id] || undefined,
    });
    if (error) return toast.error(error.message);
    toast.success("Report verified and RescueCoins credited!");
    setReviewNotes((prev) => {
      const n = { ...prev };
      delete n[id];
      return n;
    });
    load();
  };

  const dismissAbuse = async (id: string) => {
    if (!userId) return;
    const { error } = await supabase.rpc("reject_abuse_report", {
      report_id: id,
      volunteer_id: userId,
      notes: reviewNotes[id] || undefined,
    });
    if (error) return toast.error(error.message);
    toast.success("Report rejected");
    setReviewNotes((prev) => {
      const n = { ...prev };
      delete n[id];
      return n;
    });
    load();
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
      if (filter === "open" && ["rescued", "closed", "cancelled"].includes(c.status)) return false;
      if (filter === "mine" && c.assigned_to !== userId) return false;
      if (term && !`${c.species} ${c.description} ${c.location_text}`.toLowerCase().includes(term))
        return false;
      return true;
    });
  }, [cases, q, filter, statusFilter, priorityFilter, userId]);

  const mapPins = filtered
    .filter((c) => c.latitude != null && c.longitude != null)
    .map((c) => ({
      id: c.id,
      lat: c.latitude as number,
      lng: c.longitude as number,
      status: c.status,
      title: `${c.priority.toUpperCase()} · ${c.species}`,
      subtitle: c.location_text,
      href: `/cases/${c.id}`,
    }));

  const active = cases.filter((c) => !["rescued", "closed", "cancelled"].includes(c.status));
  const critical = active.filter((c) => c.priority === "critical" || c.priority === "high");
  const mine = cases.filter(
    (c) => c.assigned_to === userId && !["rescued", "closed", "cancelled"].includes(c.status),
  );

  return (
    <div className="pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-2">
            <Radio className="h-6 w-6 text-primary animate-pulse" /> Live Ops
          </h1>
          <p className="text-sm text-muted-foreground mt-1 flex flex-wrap items-center gap-2">
            <span>{email}</span>
            <Badge variant="outline" className="border-primary/40 text-primary">
              {role ?? "loading"}
            </Badge>
            <span className="text-xs">· Realtime sync active</span>
          </p>
        </div>
        <Button variant="outline" onClick={signOut}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </Button>
      </div>

      <div className="mt-6 grid gap-4 grid-cols-2 sm:grid-cols-4">
        <Stat label="Open" value={loading ? null : active.length} />
        <Stat label="Critical / High" value={loading ? null : critical.length} accent />
        <Stat label="Assigned to me" value={loading ? null : mine.length} />
        <Stat label="Recent total" value={loading ? null : cases.length} />
      </div>

      {role === "user" && (
        <div className="mt-6 rounded-xl border border-warning/40 bg-warning/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold flex items-center gap-2 text-sm">
              <ShieldAlert className="h-4 w-4 text-warning" /> Volunteer access needed
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Your User ID: <code className="font-mono select-all">{userId}</code> — share this with
              an admin or request volunteer access below.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={claimVolunteer}>
            Request volunteer role
          </Button>
        </div>
      )}

      <Tabs defaultValue="cases" className="mt-8">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="cases">Cases queue</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          {(role === "admin" || role === "volunteer") && (
            <TabsTrigger value="abuse">
              Abuse review ({abuseReports.filter((r) => r.status === "reported").length})
            </TabsTrigger>
          )}
          {role === "admin" && <TabsTrigger value="ngos">NGO management</TabsTrigger>}
          {role === "admin" && <TabsTrigger value="volunteers">Volunteers</TabsTrigger>}
        </TabsList>

        <TabsContent value="analytics" className="mt-4">
          <OpsAnalytics cases={cases} />
        </TabsContent>

        {role === "admin" && (
          <TabsContent value="volunteers" className="mt-4">
            <div className="rounded-xl border border-border bg-card p-6 max-w-xl">
              <h2 className="text-lg font-semibold">Promote User to Volunteer</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Users can sign up on the Auth page and share their User UUID from their dashboard
                banner. Paste their UUID below to grant volunteer permissions.
              </p>
              <form
                className="mt-4 flex flex-col sm:flex-row gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const fd = new FormData(form);
                  const uid = String(fd.get("uid") || "").trim();
                  if (!uid) return;
                  const { error } = await supabase
                    .from("user_roles")
                    .insert({ user_id: uid, role: "volunteer" });
                  if (error) return toast.error(error.message);
                  toast.success("User promoted to volunteer");
                  form.reset();
                }}
              >
                <Input
                  name="uid"
                  placeholder="User UUID (e.g. 550e8400-e29b-…)"
                  className="flex-1 font-mono text-xs"
                  required
                />
                <Button type="submit" className="bg-primary text-primary-foreground">
                  Grant Volunteer Role
                </Button>
              </form>
            </div>
          </TabsContent>
        )}

        <TabsContent value="abuse" className="mt-4">
          <div className="flex flex-wrap gap-2 items-center mb-4">
            <Select
              value={abuseStatusFilter}
              onValueChange={(v) =>
                setAbuseStatusFilter(v as "all" | "reported" | "verified" | "rejected")
              }
            >
              <SelectTrigger className="w-[180px] h-9 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="reported">Reported</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground ml-auto">
              Verified reports award 100 RC to reporter &amp; 20 RC to reviewer.
            </span>
          </div>

          <div className="grid gap-4">
            {abuseReports
              .filter((r) => abuseStatusFilter === "all" || r.status === abuseStatusFilter)
              .map((report) => (
                <div key={report.id} className="bg-card border border-border p-5 rounded-xl">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant={report.status === "reported" ? "destructive" : "outline"}>
                          {report.status.toUpperCase()}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-sm font-medium leading-relaxed">{report.description}</p>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                        <MapPin className="w-3.5 h-3.5 text-primary" /> {report.location_text}
                      </div>
                    </div>
                    {report.photo_url && (
                      <div className="w-full sm:w-28 shrink-0">
                        <SignedPhoto
                          path={report.photo_url}
                          alt="Abuse report evidence"
                          className="w-full sm:w-28 h-28 object-cover rounded-lg border border-border"
                        />
                      </div>
                    )}
                  </div>

                  {report.ai_analysis && (
                    <div className="mt-4 bg-primary/5 border border-primary/20 p-3.5 rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <ShieldCheck className="w-4 h-4 text-primary" />
                        <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
                          AI Analysis
                        </span>
                        <Badge className="ml-auto text-[10px] bg-primary/10 text-primary border-primary/20">
                          Confidence: {Math.round((report.ai_analysis.ai_confidence ?? 0) * 100)}%
                        </Badge>
                      </div>
                      <p className="text-xs text-foreground/85 mb-2 italic">
                        "{report.ai_analysis.summary}"
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {report.ai_analysis.indicators?.map((ind: string, i: number) => (
                          <span
                            key={i}
                            className="text-[10px] bg-primary/10 px-2 py-0.5 rounded text-primary border border-primary/15"
                          >
                            {ind}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {report.status === "reported" && (
                    <div className="mt-4 pt-4 border-t border-border space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground block">
                          Reviewer Notes (Optional)
                        </label>
                        <Textarea
                          placeholder="Why are you verifying or rejecting this report?"
                          className="min-h-[60px] text-xs bg-background"
                          value={reviewNotes[report.id] || ""}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [report.id]: e.target.value }))
                          }
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="bg-success hover:bg-success/90 text-success-foreground"
                          onClick={() => verifyAbuse(report.id)}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Verify &amp; Reward
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => dismissAbuse(report.id)}>
                          <AlertTriangle className="w-3.5 h-3.5 mr-1.5" /> Reject
                        </Button>
                      </div>
                    </div>
                  )}

                  {report.reviewer_notes && report.status !== "reported" && (
                    <div className="mt-4 pt-4 border-t border-border">
                      <p className="text-[11px] font-mono uppercase text-muted-foreground mb-1">
                        Reviewer Feedback
                      </p>
                      <p className="text-xs italic text-muted-foreground">
                        "{report.reviewer_notes}"
                      </p>
                    </div>
                  )}
                </div>
              ))}
            {abuseReports.filter(
              (r) => abuseStatusFilter === "all" || r.status === abuseStatusFilter,
            ).length === 0 && (
              <div className="text-center py-10 border border-dashed border-border rounded-xl">
                <p className="text-sm text-muted-foreground">No abuse reports in this status.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="cases" className="mt-4">
          {/* Filter bar */}
          <div className="flex flex-wrap gap-2 items-center rounded-xl border border-border bg-card p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search species, location, details…"
                className="w-full h-8 rounded-md border border-border bg-background pl-8 pr-7 text-xs outline-none focus:border-primary/60"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-md border border-border overflow-hidden">
              {(["open", "mine", "all"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-3 h-8 text-xs font-medium capitalize ${
                    filter === f
                      ? "bg-primary text-primary-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | Status)}
            >
              <SelectTrigger className="w-[135px] h-8 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUS_ORDER.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={priorityFilter}
              onValueChange={(v) =>
                setPriorityFilter(v as "all" | "critical" | "high" | "medium" | "low")
              }
            >
              <SelectTrigger className="w-[135px] h-8 text-xs">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>

            <div className="ml-auto inline-flex rounded-md border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => setView("list")}
                className={`px-3 h-8 text-xs inline-flex items-center gap-1 ${
                  view === "list"
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-muted"
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView("map")}
                className={`px-3 h-8 text-xs inline-flex items-center gap-1 ${
                  view === "map"
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-muted"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>
          </div>

          {loading ? (
            <div className="mt-4 grid gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-28 rounded-xl" />
              ))}
            </div>
          ) : view === "map" ? (
            <div className="mt-4">
              {mapPins.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  No geolocated cases in current filter.
                </div>
              ) : (
                <Suspense fallback={<div className="h-[500px] rounded-xl skeleton" />}>
                  <MultiMap
                    pins={mapPins}
                    height={500}
                    onPinClick={(id) => nav({ to: "/cases/$id", params: { id } })}
                  />
                </Suspense>
              )}
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {filtered.length === 0 && (
                <p className="text-sm text-muted-foreground py-8 text-center border border-dashed border-border rounded-xl">
                  No cases match the current filters.
                </p>
              )}
              {filtered.map((c) => {
                const canManage = role === "admin" || role === "volunteer";
                const isMine = c.assigned_to === userId;
                const pulsing = pulseIds.has(c.id);
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border bg-card p-4 transition-all ${
                      pulsing
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        className={
                          c.priority === "critical"
                            ? "bg-primary text-primary-foreground"
                            : c.priority === "high"
                              ? "bg-warning/15 text-warning border border-warning/30"
                              : ""
                        }
                      >
                        {c.priority}
                      </Badge>
                      <Badge variant="outline">{c.species}</Badge>
                      <Badge
                        variant="outline"
                        className={c.status === "reported" ? "border-primary/40 text-primary" : ""}
                      >
                        {c.status.replace("_", " ")}
                      </Badge>
                      {isMine && (
                        <Badge className="bg-secondary text-secondary-foreground">MINE</Badge>
                      )}
                      {c.photo_url && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Camera className="w-3 h-3" /> Photo
                        </span>
                      )}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="mt-2 text-sm line-clamp-2">{c.description}</p>
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      {c.location_text}
                    </div>
                    {canManage && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!c.assigned_to && (
                          <Button size="sm" variant="outline" onClick={() => claimCase(c.id)}>
                            <HandHelping className="mr-1.5 h-3.5 w-3.5" />
                            Claim
                          </Button>
                        )}
                        <Select
                          value={c.status}
                          onValueChange={(v) => quickStatus(c.id, v as Status)}
                        >
                          <SelectTrigger className="h-8 w-[150px] text-xs">
                            <SelectValue placeholder="Set status" />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_ORDER.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s.replace("_", " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="ghost" asChild>
                          <Link to="/cases/$id" params={{ id: c.id }}>
                            Open →
                          </Link>
                        </Button>
                      </div>
                    )}
                    {!canManage && (
                      <Link
                        to="/cases/$id"
                        params={{ id: c.id }}
                        className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
                      >
                        Open case →
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          <OpsAnalytics cases={cases} />
        </TabsContent>

        {role === "admin" && (
          <TabsContent value="ngos" className="mt-4">
            <div className="rounded-xl border border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">NGO Directory Management</h2>
                <p className="text-sm text-muted-foreground">
                  Add verified rescue organizations so citizens can call or navigate to them.
                </p>
              </div>
              <Dialog open={ngoOpen} onOpenChange={setNgoOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-primary text-primary-foreground">
                    <Plus className="mr-2 h-4 w-4" />
                    Add NGO
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add Rescue NGO</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={addNgo} className="space-y-3 mt-2">
                    <div>
                      <Label>Name</Label>
                      <Input name="name" required className="mt-1.5" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>City</Label>
                        <Input name="city" required className="mt-1.5" />
                      </div>
                      <div>
                        <Label>Phone</Label>
                        <Input name="phone" className="mt-1.5" />
                      </div>
                    </div>
                    <div>
                      <Label>Species supported (comma-separated)</Label>
                      <Input
                        name="species_support"
                        placeholder={SPECIES.join(", ")}
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label>Description</Label>
                      <Textarea name="description" rows={2} className="mt-1.5" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Email</Label>
                        <Input name="email" type="email" className="mt-1.5" />
                      </div>
                      <div>
                        <Label>Website</Label>
                        <Input name="website" className="mt-1.5" />
                      </div>
                    </div>
                    <div>
                      <Label>Address</Label>
                      <Input name="address" className="mt-1.5" />
                    </div>
                    <div>
                      <Label>Hours</Label>
                      <Input name="hours" placeholder="9am–6pm daily or 24/7" className="mt-1.5" />
                    </div>
                    <Button type="submit" className="w-full bg-primary text-primary-foreground">
                      Save NGO
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number | null; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      {value === null ? (
        <div className="skeleton h-9 w-16" />
      ) : (
        <div className={`text-3xl font-semibold tabular-nums ${accent ? "text-primary" : ""}`}>
          {value}
        </div>
      )}
      <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
