import { PageHeader } from "@/components/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useState, useMemo, lazy, Suspense } from "react";
import { SPECIES } from "@/lib/rescue-data";
import { aiSearchNgos } from "@/lib/ai-search.functions";
import {
  MapPin,
  Phone,
  Globe,
  Search,
  Sparkles,
  Loader2,
  Navigation,
  ShieldCheck,
  List as ListIcon,
  Map as MapIcon,
  X,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { useLocation, haversineKm } from "@/lib/location-context";
import { usePersistedState } from "@/lib/use-persisted-state";

const MultiMap = lazy(() =>
  import("@/components/rescue-map").then((m) => ({ default: m.MultiMap })),
);

const ngosQuery = queryOptions({
  queryKey: ["ngos"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ngos")
      .select("*")
      .order("verified", { ascending: false })
      .order("name");
    if (error) throw error;
    return data ?? [];
  },
});

export const Route = createFileRoute("/ngos")({
  head: () => ({
    meta: [
      { title: "NGO Directory — rescuenear.me" },
      {
        name: "description",
        content:
          "Find animal-rescue NGOs across India by species, city, distance, and open hours. Call or get directions in one tap.",
      },
    ],
  }),
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(ngosQuery);
  },
  pendingComponent: () => (
    <div className="space-y-4 py-4">
      <div className="skeleton h-10 w-64" />
      <div className="skeleton h-12 w-full" />
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton h-48 rounded-xl" />
        ))}
      </div>
    </div>
  ),
  component: NGOs,
});

function isOpenNow(hours: string | null | undefined): boolean | null {
  if (!hours) return null;
  const h = hours.toLowerCase();
  if (h.includes("24") && (h.includes("7") || h.includes("hour"))) return true;
  const m = h.match(/(\d{1,2})\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})\s*(am|pm)?/i);
  if (!m) return null;
  const to24 = (n: string, mer: string | undefined) => {
    let x = parseInt(n, 10);
    if (mer === "pm" && x < 12) x += 12;
    if (mer === "am" && x === 12) x = 0;
    return x;
  };
  const start = to24(m[1], m[2]);
  const end = to24(m[3], m[4] ?? m[2]);
  const now = new Date().getHours();
  if (end > start) return now >= start && now < end;
  return now >= start || now < end;
}

function NGOs() {
  const { data } = useSuspenseQuery(ngosQuery);
  const { loc, request, status: locStatus } = useLocation();
  const [q, setQ] = usePersistedState<string>("ngos.q", "");
  const [species, setSpecies] = usePersistedState<string>("ngos.species", "all");
  const [city, setCity] = usePersistedState<string>("ngos.city", "all");
  const [openOnly, setOpenOnly] = usePersistedState<boolean>("ngos.openOnly", false);
  const [radius, setRadius] = usePersistedState<number>("ngos.radius", 50);
  const [useLoc, setUseLoc] = usePersistedState<boolean>("ngos.useLoc", true);
  const [view, setView] = usePersistedState<"list" | "map">("ngos.view", "list");

  const aiSearch = useServerFn(aiSearchNgos);
  const [aiOpen, setAiOpen] = useState(false);
  const aiQuery = useQuery({
    queryKey: ["ai-ngo-search", q, species, loc?.label ?? city],
    queryFn: async () => {
      const cityHint = city !== "all" ? city : loc?.label || undefined;
      return aiSearch({
        data: {
          query: `${species !== "all" ? species + " — " : ""}${q || "animal rescue NGO"}`,
          city: cityHint,
        },
      });
    },
    enabled: false,
  });

  const cities = useMemo(() => {
    const set = new Set<string>();
    data.forEach((n) => {
      const c = (n.city || "").trim();
      if (c) set.add(c);
    });
    return [...set].sort();
  }, [data]);

  const origin = useMemo(
    () => (useLoc && loc ? { lat: loc.lat, lng: loc.lng } : null),
    [useLoc, loc],
  );

  type NgoWithDist = (typeof data)[number] & { _d?: number };

  const filtered = useMemo<NgoWithDist[]>(() => {
    const term = q.trim().toLowerCase();
    let list: NgoWithDist[] = data.filter((n) => {
      if (species !== "all" && !n.species_support.includes(species)) return false;
      if (city !== "all" && (n.city || "").trim() !== city) return false;
      if (openOnly && isOpenNow(n.hours) !== true) return false;
      if (
        term &&
        !`${n.name} ${n.city} ${n.description ?? ""} ${n.species_support.join(" ")}`
          .toLowerCase()
          .includes(term)
      ) {
        return false;
      }
      return true;
    });

    if (origin) {
      list = list
        .map((n) => ({
          ...n,
          _d:
            n.latitude != null && n.longitude != null
              ? haversineKm(origin, { lat: n.latitude, lng: n.longitude })
              : Infinity,
        }))
        .filter((n) => n._d <= radius)
        .sort((a, b) => a._d - b._d);
    }
    return list;
  }, [data, q, species, city, openOnly, origin, radius]);

  const runAi = () => {
    if (q.trim().length < 3 && species === "all" && city === "all") {
      toast.error("Type a city, species, or keyword first");
      return;
    }
    setAiOpen(true);
    aiQuery.refetch();
  };

  const pins = filtered
    .filter(
      (n): n is NgoWithDist & { latitude: number; longitude: number } =>
        n.latitude != null && n.longitude != null,
    )
    .map((n) => ({
      id: n.id,
      lat: n.latitude,
      lng: n.longitude,
      title: n.name,
      subtitle: `${n.city}${n._d != null && Number.isFinite(n._d) ? ` · ${n._d.toFixed(1)} km` : ""}`,
      href: n.phone ? `tel:${n.phone}` : undefined,
    }));

  const anyFilter = q !== "" || species !== "all" || city !== "all" || openOnly;

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Directory"
        title="Rescue NGOs"
        description={`${filtered.length} organization${filtered.length === 1 ? "" : "s"}${origin ? ` within ${radius} km of ${loc?.label ?? "you"}` : " across India"}`}
        actions={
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
        }
      />

      {/* Filter Bar */}
      <div className="mt-6 rounded-xl border border-border bg-card p-3 sm:p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-[1fr_160px_160px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, city, keyword…"
              aria-label="Search NGOs"
              className="w-full bg-background border border-border rounded-lg pl-9 pr-8 h-10 text-sm focus:border-primary/60 outline-none"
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

          <select
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
            aria-label="Filter by species"
            className="bg-background border border-border rounded-lg px-3 h-10 text-sm focus:border-primary/60 outline-none"
          >
            <option value="all">All species</option>
            {SPECIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
            className="bg-background border border-border rounded-lg px-3 h-10 text-sm focus:border-primary/60 outline-none"
          >
            <option value="all">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => (loc ? setUseLoc((v) => !v) : request())}
              className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border text-xs font-medium transition-colors ${
                origin
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background border-border hover:bg-secondary text-foreground"
              }`}
            >
              {locStatus === "loading" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5" />
              )}
              {origin ? `Near ${loc?.label ?? "you"}` : loc ? "Use location" : "Enable GPS"}
            </button>

            <button
              type="button"
              onClick={() => setOpenOnly((v) => !v)}
              aria-pressed={openOnly}
              className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border text-xs font-medium transition-colors ${
                openOnly
                  ? "bg-success/15 text-success border-success/40"
                  : "bg-background border-border hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <Clock className="h-3.5 w-3.5" /> Open now
            </button>
          </div>
        </div>

        {origin && (
          <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center justify-between sm:w-52 shrink-0 text-xs">
              <span className="text-muted-foreground">Search radius</span>
              <span className="font-mono font-semibold text-foreground">{radius} km</span>
            </div>
            <input
              type="range"
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              min={5}
              max={500}
              step={5}
              aria-label="Search radius in kilometers"
              className="w-full"
            />
          </div>
        )}

        {anyFilter && (
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                setQ("");
                setSpecies("all");
                setCity("all");
                setOpenOnly(false);
              }}
              className="text-xs text-primary hover:underline font-medium"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Map or List */}
      {view === "map" ? (
        <div className="mt-6">
          {pins.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <p className="text-sm text-muted-foreground">
                No geolocated NGOs match your current filter.
              </p>
              {origin && (
                <button
                  type="button"
                  onClick={() => setUseLoc(false)}
                  className="mt-3 text-xs text-primary hover:underline font-medium"
                >
                  Show all NGOs across India
                </button>
              )}
            </div>
          ) : (
            <Suspense
              fallback={<div className="h-[520px] rounded-xl border border-border skeleton" />}
            >
              <MultiMap pins={pins} height={520} />
            </Suspense>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.length === 0 && (
            <div className="md:col-span-2 rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <p className="text-base font-medium">No NGOs match your current filters</p>
              <p className="text-sm text-muted-foreground mt-1">
                {origin && radius < 500
                  ? `No organizations found within ${radius} km.`
                  : "Try clearing filters or ask AI to search wider."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {origin && (
                  <button
                    type="button"
                    onClick={() => setUseLoc(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 h-9 text-xs font-medium hover:bg-secondary"
                  >
                    Show All India
                  </button>
                )}
                <button
                  type="button"
                  onClick={runAi}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 h-9 text-xs font-semibold hover:brightness-110"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Ask AI to find one
                </button>
              </div>
            </div>
          )}

          {filtered.map((n) => {
            const open = isOpenNow(n.hours);
            return (
              <article
                key={n.id}
                className="rounded-xl border border-border bg-card p-5 flex flex-col hover:border-primary/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold leading-snug flex items-center gap-1.5 flex-wrap">
                      <span>{n.name}</span>
                      {n.verified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                          <ShieldCheck className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </h3>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>
                        {n.city}
                        {n.address ? ` · ${n.address}` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {n._d != null && Number.isFinite(n._d) && (
                      <span className="font-mono text-xs bg-primary/10 border border-primary/30 text-primary px-2 py-0.5 rounded-md tabular-nums">
                        {n._d.toFixed(1)} km
                      </span>
                    )}
                    {open === true && (
                      <span className="text-[11px] font-medium text-success bg-success/10 border border-success/30 px-2 py-0.5 rounded-md">
                        Open now
                      </span>
                    )}
                    {open === false && (
                      <span className="text-[11px] font-medium text-muted-foreground bg-secondary px-2 py-0.5 rounded-md">
                        Closed
                      </span>
                    )}
                  </div>
                </div>

                {n.description && (
                  <p className="mt-3 text-sm text-foreground/85 leading-relaxed">{n.description}</p>
                )}

                {n.species_support?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {n.species_support.map((s: string) => (
                      <span
                        key={s}
                        className="text-[11px] font-medium bg-secondary text-secondary-foreground px-2 py-0.5 rounded-md capitalize"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {n.hours && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {n.hours}
                    </span>
                  )}
                  {n.website && (
                    <a
                      href={n.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                    >
                      <Globe className="h-3 w-3" /> Website
                    </a>
                  )}
                </div>

                <div className="mt-auto pt-4 flex gap-2">
                  {n.phone ? (
                    <a
                      href={`tel:${n.phone}`}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-3 h-10 text-sm font-semibold hover:brightness-110 transition-all"
                    >
                      <Phone className="h-4 w-4" /> Call {n.phone}
                    </a>
                  ) : (
                    <span className="flex-1 inline-flex items-center justify-center border border-border rounded-lg px-3 h-10 text-xs text-muted-foreground">
                      No phone listed
                    </span>
                  )}
                  {n.latitude != null && n.longitude != null && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${n.latitude},${n.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center border border-border rounded-lg h-10 w-10 hover:bg-secondary transition-colors"
                      aria-label={`Directions to ${n.name}`}
                      title="Directions"
                    >
                      <Navigation className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* AI Wider Search CTA */}
      {view === "list" && filtered.length > 0 && (
        <div className="mt-8 rounded-xl border border-dashed border-border bg-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-base font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Can't find the right NGO?
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Ask AI to suggest local vets, wildlife rescuers, or municipal helplines.
            </p>
          </div>
          <button
            type="button"
            onClick={runAi}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background hover:bg-secondary px-4 h-10 text-xs font-semibold transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" /> AI Search
          </button>
        </div>
      )}

      {aiOpen && (
        <div className="mt-6 rounded-xl border border-primary/30 bg-card p-5 relative">
          <button
            type="button"
            onClick={() => setAiOpen(false)}
            aria-label="Close AI suggestions"
            className="absolute top-3 right-3 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> AI Suggestions
          </div>
          {aiQuery.isFetching && (
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Searching local rescue
              networks…
            </div>
          )}
          {aiQuery.error && (
            <div className="mt-3 text-sm text-destructive">AI search failed. Please try again.</div>
          )}
          {aiQuery.data?.error && (
            <div className="mt-3 text-sm text-muted-foreground">{aiQuery.data.error}</div>
          )}
          {aiQuery.data?.answer && (
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
              {aiQuery.data.answer}
            </div>
          )}
          <p className="mt-3 text-[11px] font-mono text-muted-foreground">
            AI-generated · always verify phone numbers before calling.
          </p>
        </div>
      )}
    </div>
  );
}
