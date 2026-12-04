import { PageHeader } from "@/components/page-header";
import { SignedPhoto } from "@/components/signed-photo";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { SPECIES } from "@/lib/rescue-data";
import { uploadCasePhoto } from "@/lib/photos";
import { compressImage } from "@/lib/photo-compress";
import { saveLostFoundToken } from "@/lib/recent-tokens";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Plus, MapPin, Search, Phone, X, Loader2, Camera, ArrowRight } from "lucide-react";
import { z } from "zod";

const LF_PUBLIC_COLS =
  "id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at";

const lfQuery = queryOptions({
  queryKey: ["lost_found"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("lost_found")
      .select(LF_PUBLIC_COLS)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data ?? [];
  },
});

export const Route = createFileRoute("/lost-found")({
  head: () => ({
    meta: [
      { title: "Lost & Found pets — rescuenear.me" },
      {
        name: "description",
        content: "Post lost or found animals and help reunite them with their families.",
      },
    ],
  }),
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(lfQuery);
  },
  pendingComponent: () => (
    <div className="space-y-4 py-4">
      <div className="skeleton h-10 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-64 rounded-xl" />
        ))}
      </div>
    </div>
  ),
  component: LostFound,
});

const schema = z.object({
  post_type: z.enum(["lost", "found"]),
  species: z.string().min(1),
  description: z.string().trim().min(5, "Please describe the animal (at least 5 chars)").max(1000),
  location_text: z.string().trim().min(3, "Please provide a location").max(300),
  contact: z.string().trim().min(3, "Please provide a contact method").max(100),
  contact_name: z.string().trim().max(100).optional().or(z.literal("")),
  contact_phone: z.string().trim().max(30).optional().or(z.literal("")),
  last_seen_at: z.string().optional().or(z.literal("")),
});

function LostFound() {
  const { data } = useSuspenseQuery(lfQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [species, setSpecies] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "lost" | "found">("all");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const filtered = data
    .filter((p) => (tab === "all" ? true : p.post_type === tab))
    .filter((p) => (species === "all" ? true : p.species === species))
    .filter(
      (p) =>
        !q ||
        `${p.description} ${p.location_text} ${p.species}`.toLowerCase().includes(q.toLowerCase()),
    );

  const counts = {
    all: data.length,
    lost: data.filter((p) => p.post_type === "lost").length,
    found: data.filter((p) => p.post_type === "found").length,
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;
    if (preview) URL.revokeObjectURL(preview);
    const compressed = await compressImage(raw, { maxDim: 1600, quality: 0.82 });
    setFile(compressed);
    setPreview(URL.createObjectURL(compressed));
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const fd = new FormData(e.currentTarget);
    const raw = Object.fromEntries(fd);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      let photo_url: string | null = null;
      if (file) {
        photo_url = await uploadCasePhoto(file);
        if (!photo_url) toast.warning("Photo upload failed — posting without photo.");
      }

      const post_token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      const { data: inserted, error } = await supabase
        .from("lost_found")
        .insert({
          post_type: parsed.data.post_type,
          species: parsed.data.species,
          description: parsed.data.description,
          location_text: parsed.data.location_text,
          contact: parsed.data.contact,
          contact_name: parsed.data.contact_name || null,
          contact_phone: parsed.data.contact_phone || null,
          last_seen_at: parsed.data.last_seen_at
            ? new Date(parsed.data.last_seen_at).toISOString()
            : null,
          photo_url,
          post_token,
        })
        .select("id")
        .single();

      if (error) {
        toast.error(error.message);
        return;
      }
      if (inserted?.id) {
        saveLostFoundToken(inserted.id, post_token);
      }

      toast.success("Lost & Found notice published");
      setOpen(false);
      setFile(null);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      qc.invalidateQueries({ queryKey: ["lost_found"] });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Reunions"
        title="Lost & Found"
        description="Help reunite missing pets with their families across India."
        actions={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 h-10 rounded-lg text-sm font-semibold hover:brightness-110 transition-all"
          >
            <Plus className="h-4 w-4" /> Post Notice
          </button>
        }
      />

      {/* Filter bar */}
      <div className="mt-6 rounded-xl border border-border bg-card p-3 sm:p-4 grid gap-3 md:grid-cols-[1fr_160px_auto] items-center">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search breed, markings, area, species…"
            aria-label="Search lost and found posts"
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

        <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
          {(["all", "lost", "found"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 h-8 rounded-md text-xs font-medium capitalize transition-colors ${
                tab === t
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t} <span className="font-mono text-[10px] opacity-65 ml-1">{counts[t]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <p className="text-base font-medium">No notices match your filter</p>
            <p className="text-sm text-muted-foreground mt-1">
              Post a lost or found notice to alert people nearby.
            </p>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 h-9 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Post Notice
            </button>
          </div>
        )}

        {filtered.map((p) => (
          <Link
            key={p.id}
            to="/lost-found/$id"
            params={{ id: p.id }}
            className="rounded-xl border border-border bg-card overflow-hidden flex flex-col hover:border-primary/50 transition-colors group"
          >
            {p.photo_url && (
              <div className="aspect-[16/10] bg-muted overflow-hidden border-b border-border">
                <SignedPhoto
                  path={p.photo_url}
                  alt={`${p.species} ${p.post_type}`}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  fallbackClassName="w-full h-full"
                />
              </div>
            )}

            <div className="p-4 flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wide ${
                      p.post_type === "lost"
                        ? "bg-primary text-primary-foreground"
                        : "bg-warning/15 text-warning border border-warning/30"
                    }`}
                  >
                    {p.post_type}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-secondary-foreground">
                    {p.species}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-medium capitalize ${
                    p.status === "reunited" ? "text-success" : "text-muted-foreground"
                  }`}
                >
                  {p.status}
                </span>
              </div>

              <p className="mt-3 text-sm line-clamp-3 leading-relaxed text-foreground/90">
                {p.description}
              </p>

              <div className="mt-auto pt-4 space-y-1.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="truncate">{p.location_text}</span>
                </div>
                {p.contact_phone && (
                  <div className="flex items-center gap-1.5 font-mono">
                    <Phone className="h-3 w-3 shrink-0" /> {p.contact_phone}
                  </div>
                )}
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span>
                    {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })}
                    {p.last_seen_at &&
                      ` · seen ${formatDistanceToNow(new Date(p.last_seen_at), { addSuffix: true })}`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:text-primary transition-colors" />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Accessible Dialog Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Post a Lost or Found Notice</DialogTitle>
          </DialogHeader>

          <form onSubmit={submit} className="mt-2 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Notice Type">
                <select
                  name="post_type"
                  defaultValue="lost"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                >
                  <option value="lost">Lost — I lost my pet</option>
                  <option value="found">Found — I found an animal</option>
                </select>
              </Field>
              <Field label="Species">
                <select
                  name="species"
                  defaultValue="Dog"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                >
                  {SPECIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Description">
              <textarea
                name="description"
                rows={3}
                required
                placeholder="Breed, color, collar, markings, microchip details…"
                className="w-full rounded-lg border border-border p-3 text-sm bg-background outline-none focus:border-primary/60"
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Area / Neighborhood">
                <input
                  name="location_text"
                  required
                  placeholder="Area, neighborhood, city"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                />
              </Field>
              <Field label="Last Seen (optional)">
                <input
                  name="last_seen_at"
                  type="datetime-local"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your Name (optional)">
                <input
                  name="contact_name"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                />
              </Field>
              <Field label="Phone (optional)">
                <input
                  name="contact_phone"
                  placeholder="+91 98…"
                  className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
                />
              </Field>
            </div>

            <Field label="Public Contact Info *">
              <input
                name="contact"
                required
                placeholder="Phone number or email shown on the post"
                className="w-full rounded-lg border border-border px-3 h-10 text-sm bg-background outline-none focus:border-primary/60"
              />
            </Field>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-foreground">Photo (optional)</div>
              <label className="flex items-center gap-3 rounded-lg border border-dashed border-border hover:border-primary/50 p-3 cursor-pointer bg-secondary/20">
                {preview ? (
                  <img
                    src={preview}
                    alt="Preview"
                    className="h-14 w-14 rounded-md object-cover border border-border"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-md bg-background border border-border flex items-center justify-center text-muted-foreground">
                    <Camera className="w-4 h-4" />
                  </div>
                )}
                <div className="text-xs text-muted-foreground">
                  {file ? file.name : "Click to upload a clear photo"}
                </div>
                <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary text-primary-foreground h-11 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60 transition-all"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {submitting ? "Publishing…" : "Publish Notice"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <div className="text-xs font-medium text-foreground">{label}</div>
      {children}
    </label>
  );
}
