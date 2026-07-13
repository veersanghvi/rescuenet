import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SPECIES } from "@/lib/rescue-data";
import { toast } from "sonner";
import { LogOut, Plus, ShieldAlert, MapPin, Radio, List as ListIcon, Map as MapIcon, HandHelping } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const MultiMap = lazy(() => import("@/components/rescue-map").then(m => ({ default: m.MultiMap })));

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
};

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Live ops — Rescuenet" }] }),
  component: Dashboard,
});

const STATUS_ORDER = ["reported", "assigned", "in_progress", "rescued", "closed", "cancelled"] as const;
type Status = typeof STATUS_ORDER[number];

function Dashboard() {
  const nav = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [pulseIds, setPulseIds] = useState<Set<string>>(new Set());
  const [ngoOpen, setNgoOpen] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const [filter, setFilter] = useState<"open" | "mine" | "all">("open");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | "critical" | "high" | "medium" | "low">("all");

  const load = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    setEmail(u.user.email ?? "");
    setUserId(u.user.id);
    const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
    const roles = new Set(r?.map(x => x.role));
    setRole(roles.has("admin") ? "admin" : roles.has("volunteer") ? "volunteer" : "user");
    const { data: c } = await supabase
      .from("cases")
      .select("id,species,description,location_text,status,priority,created_at,latitude,longitude,assigned_to")
      .order("created_at", { ascending: false })
      .limit(200);
    setCases((c as CaseRow[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  // Realtime feed
  useEffect(() => {
    const channel = supabase
      .channel("dashboard-cases")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, (payload) => {
        setCases((prev) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as CaseRow;
            setPulseIds((s) => { const n = new Set(s); n.add(row.id); return n; });
            setTimeout(() => setPulseIds((s) => { const n = new Set(s); n.delete(row.id); return n; }), 5000);
            toast(`🚨 New ${row.priority} case`, { description: row.description.slice(0, 80) });
            return [row, ...prev.filter(c => c.id !== row.id)];
          }
          if (payload.eventType === "UPDATE") {
            const row = payload.new as CaseRow;
            return prev.map(c => c.id === row.id ? { ...c, ...row } : c);
          }
          if (payload.eventType === "DELETE") {
            const row = payload.old as { id: string };
            return prev.filter(c => c.id !== row.id);
          }
          return prev;
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  const claimVolunteer = async () => {
    if (!userId) return;
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: "volunteer" });
    if (error) return toast.error("Only an admin can grant roles. Ask a Rescuenet admin.");
    toast.success("Volunteer role added");
    load();
  };

  const claimCase = async (id: string) => {
    if (!userId) return;
    const { error } = await supabase.from("cases").update({ assigned_to: userId, status: "assigned" }).eq("id", id);
    if (error) return toast.error(error.message);
    await supabase.from("case_updates").insert({
      case_id: id, message: `Claimed by ${email}`, new_status: "assigned", author_id: userId, author_name: email,
    });
    toast.success("Case claimed");
  };

  const quickStatus = async (id: string, s: Status) => {
    if (!userId) return;
    const { error } = await supabase.from("cases").update({ status: s }).eq("id", id);
    if (error) return toast.error(error.message);
    await supabase.from("case_updates").insert({
      case_id: id, message: `Status → ${s.replace("_"," ")}`, new_status: s, author_id: userId, author_name: email,
    });
  };

  const addNgo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const species_support = String(fd.get("species_support") || "").split(",").map(s => s.trim()).filter(Boolean);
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
    toast.success("NGO added");
    setNgoOpen(false);
  };

  const filtered = useMemo(() => {
    return cases.filter(c => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
      if (filter === "open" && ["rescued","closed","cancelled"].includes(c.status)) return false;
      if (filter === "mine" && c.assigned_to !== userId) return false;
      return true;
    });
  }, [cases, filter, statusFilter, priorityFilter, userId]);

  const mapPins = filtered
    .filter(c => c.latitude != null && c.longitude != null)
    .map(c => ({
      id: c.id,
      lat: c.latitude as number,
      lng: c.longitude as number,
      status: c.status,
      title: `${c.priority.toUpperCase()} · ${c.species}`,
      subtitle: c.location_text,
      href: `/cases/${c.id}`,
    }));

  const active = cases.filter(c => !["rescued","closed","cancelled"].includes(c.status));
  const critical = active.filter(c => c.priority === "critical" || c.priority === "high");
  const mine = cases.filter(c => c.assigned_to === userId && !["rescued","closed","cancelled"].includes(c.status));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl flex items-center gap-2">
            <Radio className="h-6 w-6 text-primary animate-pulse" /> Live ops
          </h1>
          <p className="text-sm text-muted-foreground">
            {email} · <Badge variant="outline" className="border-primary/40 text-primary">{role ?? "…"}</Badge>
            <span className="ml-2 text-xs">Auto-refreshes as new cases arrive</span>
          </p>
        </div>
        <Button variant="outline" onClick={signOut}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Open" value={active.length} />
        <Stat label="Critical / High" value={critical.length} accent />
        <Stat label="Mine" value={mine.length} />
        <Stat label="Total (recent)" value={cases.length} />
      </div>

      {role === "user" && (
        <div className="mt-6 rounded-lg border border-accent/40 bg-accent/10 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold flex items-center gap-2"><ShieldAlert className="h-4 w-4" />Get involved</div>
            <p className="text-sm text-muted-foreground">Request volunteer access to claim and resolve cases.</p>
          </div>
          <Button variant="outline" onClick={claimVolunteer}>Request volunteer role</Button>
        </div>
      )}

      <Tabs defaultValue="cases" className="mt-8">
        <TabsList>
          <TabsTrigger value="cases">Cases queue</TabsTrigger>
          {role === "admin" && <TabsTrigger value="ngos">NGO management</TabsTrigger>}
        </TabsList>

        <TabsContent value="cases" className="mt-4">
          {/* Filter bar */}
          <div className="flex flex-wrap gap-2 items-center rounded-lg border border-border bg-card p-3">
            <div className="inline-flex rounded-md border border-border overflow-hidden">
              {(["open","mine","all"] as const).map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider ${filter === f ? "bg-primary text-primary-foreground" : "bg-transparent text-muted-foreground hover:bg-muted"}`}>
                  {f}
                </button>
              ))}
            </div>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
              <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUS_ORDER.map(s => <SelectItem key={s} value={s}>{s.replace("_"," ")}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as any)}>
              <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <div className="ml-auto inline-flex rounded-md border border-border overflow-hidden">
              <button onClick={() => setView("list")}
                className={`px-3 py-1.5 text-xs inline-flex items-center gap-1 ${view === "list" ? "bg-secondary text-secondary-foreground" : "bg-transparent text-muted-foreground hover:bg-muted"}`}>
                <ListIcon className="h-3 w-3" /> List
              </button>
              <button onClick={() => setView("map")}
                className={`px-3 py-1.5 text-xs inline-flex items-center gap-1 ${view === "map" ? "bg-secondary text-secondary-foreground" : "bg-transparent text-muted-foreground hover:bg-muted"}`}>
                <MapIcon className="h-3 w-3" /> Map
              </button>
            </div>
          </div>

          {view === "map" ? (
            <div className="mt-4">
              {mapPins.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No geolocated cases in current filter.</div>
              ) : (
                <Suspense fallback={<div className="h-[500px] rounded-lg bg-muted animate-pulse" />}>
                  <MultiMap pins={mapPins} height={500} onPinClick={(id) => nav({ to: "/cases/$id", params: { id } })} />
                </Suspense>
              )}
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {filtered.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No cases match.</p>}
              {filtered.map(c => {
                const canManage = role === "admin" || role === "volunteer";
                const isMine = c.assigned_to === userId;
                const pulsing = pulseIds.has(c.id);
                return (
                  <div key={c.id}
                    className={`rounded-lg border bg-card p-4 transition-all ${pulsing ? "border-primary ring-2 ring-primary/30 animate-pulse" : "border-border hover:border-primary/50"}`}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={c.priority === "critical" ? "bg-primary text-primary-foreground" : c.priority === "high" ? "bg-accent text-accent-foreground" : ""}>
                        {c.priority}
                      </Badge>
                      <Badge variant="outline">{c.species}</Badge>
                      <Badge variant="outline" className={c.status === "reported" ? "border-primary/40 text-primary" : ""}>
                        {c.status.replace("_", " ")}
                      </Badge>
                      {isMine && <Badge className="bg-secondary text-secondary-foreground">MINE</Badge>}
                      <span className="ml-auto text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                    </div>
                    <p className="mt-2 text-sm line-clamp-2">{c.description}</p>
                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{c.location_text}</div>
                    {canManage && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!c.assigned_to && (
                          <Button size="sm" variant="outline" onClick={() => claimCase(c.id)}>
                            <HandHelping className="mr-1 h-3 w-3" />Claim
                          </Button>
                        )}
                        <Select onValueChange={(v) => quickStatus(c.id, v as Status)}>
                          <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue placeholder="Set status" /></SelectTrigger>
                          <SelectContent>
                            {STATUS_ORDER.map(s => <SelectItem key={s} value={s}>{s.replace("_"," ")}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="ghost" asChild>
                          <Link to="/cases/$id" params={{ id: c.id }}>Open →</Link>
                        </Button>
                      </div>
                    )}
                    {!canManage && (
                      <Link to="/cases/$id" params={{ id: c.id }} className="mt-2 inline-block text-xs text-primary hover:underline">Open case →</Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {role === "admin" && (
          <TabsContent value="ngos" className="mt-4">
            <Dialog open={ngoOpen} onOpenChange={setNgoOpen}>
              <DialogTrigger asChild><Button className="bg-primary text-primary-foreground"><Plus className="mr-2 h-4 w-4" />Add NGO</Button></DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Add rescue NGO</DialogTitle></DialogHeader>
                <form onSubmit={addNgo} className="space-y-3">
                  <div><Label>Name</Label><Input name="name" required className="mt-2" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>City</Label><Input name="city" required className="mt-2" /></div>
                    <div><Label>Phone</Label><Input name="phone" className="mt-2" /></div>
                  </div>
                  <div><Label>Species supported (comma-separated)</Label><Input name="species_support" placeholder={SPECIES.join(", ")} className="mt-2" /></div>
                  <div><Label>Description</Label><Textarea name="description" rows={2} className="mt-2" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Email</Label><Input name="email" type="email" className="mt-2" /></div>
                    <div><Label>Website</Label><Input name="website" className="mt-2" /></div>
                  </div>
                  <div><Label>Address</Label><Input name="address" className="mt-2" /></div>
                  <div><Label>Hours</Label><Input name="hours" placeholder="9am–6pm daily" className="mt-2" /></div>
                  <Button type="submit" className="w-full bg-primary text-primary-foreground">Save NGO</Button>
                </form>
              </DialogContent>
            </Dialog>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className={`font-display text-3xl ${accent ? "text-primary" : ""}`}>{value}</div>
      <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}
