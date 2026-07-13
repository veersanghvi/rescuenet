import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SPECIES } from "@/lib/rescue-data";
import { toast } from "sonner";
import { LogOut, Plus, ShieldAlert, MapPin } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type Role = "admin" | "volunteer" | "user";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Rescuenet" }] }),
  component: Dashboard,
});

function Dashboard() {
  const nav = useNavigate();
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState<string>("");
  const [cases, setCases] = useState<{id:string;species:string;description:string;location_text:string;status:string;priority:string;created_at:string}[]>([]);
  const [ngoOpen, setNgoOpen] = useState(false);

  const load = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    setEmail(u.user.email ?? "");
    const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
    const roles = new Set(r?.map(x => x.role));
    setRole(roles.has("admin") ? "admin" : roles.has("volunteer") ? "volunteer" : "user");
    const { data: c } = await supabase.from("cases").select("id,species,description,location_text,status,priority,created_at").order("created_at", { ascending: false }).limit(50);
    setCases(c ?? []);
  };

  useEffect(() => { load(); }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    nav({ to: "/auth" });
  };

  const claimVolunteer = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase.from("user_roles").insert({ user_id: u.user.id, role: "volunteer" });
    if (error) return toast.error("Only an admin can grant roles. Ask a Rescuenet admin.");
    toast.success("Volunteer role added");
    load();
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

  const active = cases.filter(c => ["reported","assigned","in_progress"].includes(c.status));
  const critical = active.filter(c => c.priority === "critical" || c.priority === "high");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {email} · <Badge variant="outline" className="border-primary/40 text-primary">{role ?? "…"}</Badge>
          </p>
        </div>
        <Button variant="outline" onClick={signOut}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Active cases" value={active.length} />
        <Stat label="Critical / High" value={critical.length} accent />
        <Stat label="Total (50 recent)" value={cases.length} />
      </div>

      {role === "user" && (
        <div className="mt-6 rounded-lg border border-accent/40 bg-accent/10 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold flex items-center gap-2"><ShieldAlert className="h-4 w-4" />Get involved</div>
            <p className="text-sm text-muted-foreground">Request volunteer access to help respond to cases.</p>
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
          <div className="grid gap-3">
            {active.length === 0 && <p className="text-sm text-muted-foreground">No active cases 🎉</p>}
            {active.map(c => (
              <Link key={c.id} to="/cases/$id" params={{ id: c.id }} className="rounded-lg border border-border bg-card p-4 hover:border-primary">
                <div className="flex items-center gap-2">
                  <Badge className={c.priority === "critical" ? "bg-primary text-primary-foreground" : c.priority === "high" ? "bg-accent text-accent-foreground" : ""}>{c.priority}</Badge>
                  <Badge variant="outline">{c.species}</Badge>
                  <Badge variant="outline">{c.status.replace("_", " ")}</Badge>
                  <span className="ml-auto text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                </div>
                <p className="mt-2 text-sm line-clamp-2">{c.description}</p>
                <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{c.location_text}</div>
              </Link>
            ))}
          </div>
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
