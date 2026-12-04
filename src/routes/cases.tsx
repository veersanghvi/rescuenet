import { PageHeader } from "@/components/page-header";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState, lazy, Suspense } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SPECIES } from "@/lib/rescue-data";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import {
  MapPin,
  Search,
  Siren,
  Camera,
  List as ListIcon,
  Map as MapIcon,
  X,
  ArrowRight,
} from "lucide-react";

const MultiMap = lazy(() =>
  import("@/components/rescue-map").then((m) => ({ default: m.MultiMap })),
);

const casesQuery = queryOptions({
  queryKey: ["cases"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("cases")
      .select(
        "id, species, description, location_text, latitude, longitude, status, priority, created_at, photo_url",
      )
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data ?? [];
  },
});

export const Route = createFileRoute("/cases")({
  head: () => ({
    meta: [
      { title: "Active rescue cases — rescuenear.me" },
      {
        name: "description",
        content: "Browse all active and recently opened animal rescue cases across India.",
      },
    ],
  }),
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(casesQuery);
  },
  pendingComponent: () => (
    <div className="space-y-4 py-4">
      <div className="skeleton h-10 w-56" />
      <div className="skeleton h-11 w-full" />
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="skeleton h-28 rounded-xl" />
      ))}
    </div>
  ),
  component: Cases,
});

const STATUS_COLOR: Record<string, string> = {
  reported: "bg-primary/10 text-primary border-primary/30",
  assigned: "bg-warning/10 text-warning border-warning/30",
  in_progress: "bg-warning/15 text-warning border-warning/40",
  rescued: "bg-success/15 text-success border-success/40",
  closed: "bg-muted text-muted-foreground border-border",
  cancelled: "bg-muted text-muted-foreground border-border",
};

function Cases() {
  const { data } = useSuspenseQuery(casesQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [view, setView] = useState<"list" | "map">("list");

  useEffect(() => {
    const ch = supabase
      .channel("cases-list-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "cases" }, () => {
        qc.invalidateQueries({ queryKey: ["cases"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  const filtered = data.filter((c) => {
    if (species !== "all" && c.species !== species) return false;
    if (status !== "all" && c.status !== status) return false;
    if (
      q &&
      !`${c.description} ${c.location_text} ${c.species}`.toLowerCase().includes(q.toLowerCase())
    )
      return false;
    return true;
  });

  const pins = filtered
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

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Live Cases"
        title="Active cases"
        description={`${filtered.length} of ${data.length} recent reports`}
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                onClick={() => setView("list")}
                className={`px-3 h-8 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  view === "list"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView("map")}
                className={`px-3 h-8 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  view === "map"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3.5 h-9 text-xs font-semibold hover:brightness-110"
            >
              <Siren className="w-3.5 h-3.5" /> Report
            </Link>
          </div>
        }
      />

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search location, species, or description…"
            className="pl-9 pr-8 h-10"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <Select value={species} onValueChange={setSpecies}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Species" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All species</SelectItem>
            {SPECIES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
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

      {view === "map" ? (
        <div className="mt-6">
          {pins.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              No geolocated cases match the current filters.
            </div>
          ) : (
            <Suspense fallback={<div className="h-[500px] rounded-xl skeleton" />}>
              <MultiMap pins={pins} height={500} />
            </Suspense>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-3">
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <p className="text-sm text-muted-foreground">No cases match these filters.</p>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setSpecies("all");
                  setStatus("all");
                }}
                className="mt-3 text-xs text-primary hover:underline font-medium"
              >
                Reset filters
              </button>
            </div>
          )}
          {filtered.map((c) => (
            <Link
              key={c.id}
              to="/cases/$id"
              params={{ id: c.id }}
              className="block rounded-xl border border-border bg-card p-4 hover:border-primary/50 transition-colors group"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="border-primary/30 text-primary">
                      {c.species}
                    </Badge>
                    <Badge variant="outline" className={STATUS_COLOR[c.status] ?? ""}>
                      {c.status.replace("_", " ")}
                    </Badge>
                    {c.priority === "critical" && (
                      <Badge className="bg-primary text-primary-foreground">CRITICAL</Badge>
                    )}
                    {c.priority === "high" && (
                      <Badge className="bg-warning/15 text-warning border border-warning/30">
                        HIGH
                      </Badge>
                    )}
                    {c.photo_url && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Camera className="w-3 h-3" /> Photo
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm line-clamp-2 text-foreground/90">{c.description}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-primary" /> {c.location_text}
                    </span>
                    <span>·</span>
                    <span>{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 mt-1 transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
