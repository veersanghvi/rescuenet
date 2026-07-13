import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SPECIES } from "@/lib/rescue-data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import { MapPin, Search } from "lucide-react";

const casesQuery = queryOptions({
  queryKey: ["cases"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("cases")
      .select("id, species, description, location_text, status, priority, created_at, photo_url")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/cases")({
  head: () => ({
    meta: [
      { title: "Active rescue cases — Rescuenet" },
      { name: "description", content: "Browse all active and recently opened animal rescue cases." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(casesQuery); },
  component: Cases,
});

const STATUS_COLOR: Record<string, string> = {
  reported: "bg-primary/10 text-primary border-primary/30",
  assigned: "bg-accent/20 text-accent-foreground border-accent/40",
  in_progress: "bg-accent/30 text-accent-foreground border-accent/50",
  rescued: "bg-success/15 text-success border-success/40",
  closed: "bg-muted text-muted-foreground border-border",
  cancelled: "bg-muted text-muted-foreground border-border",
};

function Cases() {
  const { data } = useSuspenseQuery(casesQuery);
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  const filtered = data.filter(c => {
    if (species !== "all" && c.species !== species) return false;
    if (status !== "all" && c.status !== status) return false;
    if (q && !`${c.description} ${c.location_text}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Active cases</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} of {data.length} shown</p>
        </div>
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-[1fr,180px,180px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search location or description" className="pl-9" />
        </div>
        <Select value={species} onValueChange={setSpecies}>
          <SelectTrigger><SelectValue placeholder="Species" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All species</SelectItem>
            {SPECIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="reported">Reported</SelectItem>
            <SelectItem value="assigned">Assigned</SelectItem>
            <SelectItem value="in_progress">In progress</SelectItem>
            <SelectItem value="rescued">Rescued</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-6 grid gap-3">
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-12 text-center text-muted-foreground">
            No cases match. Try clearing filters.
          </div>
        )}
        {filtered.map(c => (
          <Link key={c.id} to="/cases/$id" params={{ id: c.id }} className="block rounded-xl border border-border bg-card p-4 hover:border-primary transition-colors">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/30 text-primary">{c.species}</Badge>
                  <Badge variant="outline" className={STATUS_COLOR[c.status] ?? ""}>{c.status.replace("_", " ")}</Badge>
                  {c.priority === "critical" && <Badge className="bg-primary text-primary-foreground">CRITICAL</Badge>}
                  {c.priority === "high" && <Badge className="bg-accent text-accent-foreground">HIGH</Badge>}
                </div>
                <p className="mt-2 text-sm line-clamp-2">{c.description}</p>
                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" /> {c.location_text}
                  <span>·</span>
                  <span>{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
