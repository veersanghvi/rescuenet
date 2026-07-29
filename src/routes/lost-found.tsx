import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { SPECIES } from "@/lib/rescue-data";
import { uploadCasePhoto } from "@/lib/photos";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Plus, MapPin, Search, Phone, X } from "lucide-react";
import { z } from "zod";

const LF_PUBLIC_COLS = "id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at";

const lfQuery = queryOptions({
  queryKey: ["lost_found"],
  queryFn: async () => {
    const { data, error } = await supabase.from("lost_found").select(LF_PUBLIC_COLS).order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/lost-found")({
  head: () => ({
    meta: [
      { title: "Lost & found pets — rescuenear.me" },
      { name: "description", content: "Post lost or found animals and help reunite them with their families." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(lfQuery); },
  component: LostFound,
});

const schema = z.object({
  post_type: z.enum(["lost", "found"]),
  species: z.string().min(1),
  description: z.string().trim().min(5).max(1000),
  location_text: z.string().trim().min(3).max(300),
  contact: z.string().trim().min(3).max(100),
  contact_name: z.string().trim().max(100).optional().or(z.literal("")),
  contact_phone: z.string().trim().max(30).optional().or(z.literal("")),
  last_seen_at: z.string().optional().or(z.literal("")),
});

function LostFound() {
  const { data } = useSuspenseQuery(lfQuery);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [tab, setTab] = useState<"all" | "lost" | "found">("all");

  const filtered = data
    .filter((p) => (tab === "all" ? true : p.post_type === tab))
    .filter((p) => !q || `${p.description} ${p.location_text} ${p.species}`.toLowerCase().includes(q.toLowerCase()));

  const counts = {
    all: data.length,
    lost: data.filter((p) => p.post_type === "lost").length,
    found: data.filter((p) => p.post_type === "found").length,
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const raw = Object.fromEntries(fd);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    let photo_url: string | null = null;
    if (file) photo_url = await uploadCasePhoto(file);
    const { error } = await supabase.from("lost_found").insert({
      post_type: parsed.data.post_type,
      species: parsed.data.species,
      description: parsed.data.description,
      location_text: parsed.data.location_text,
      contact: parsed.data.contact,
      contact_name: parsed.data.contact_name || null,
      contact_phone: parsed.data.contact_phone || null,
      last_seen_at: parsed.data.last_seen_at ? new Date(parsed.data.last_seen_at).toISOString() : null,
      photo_url,
    });
    if (error) return toast.error(error.message);
    toast.success("Post created");
    setOpen(false);
    setFile(null);
    qc.invalidateQueries({ queryKey: ["lost_found"] });
  };

  return (
    <div>
      <div className="border-t-4 border-foreground pt-3">
        <div className="eyebrow">Section L · Reunions</div>
        <div className="flex flex-wrap items-end justify-between gap-3 mt-1">
          <div>
            <h1 className="text-5xl md:text-6xl leading-none">Lost & Found.</h1>
            <p className="text-sm text-muted-foreground mt-2">Help reunite pets with their families.</p>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 font-mono text-xs uppercase tracking-widest hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> New post
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="mt-4 border-y border-foreground py-3 grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search description, location, species…"
            className="w-full bg-transparent border border-foreground/40 focus:border-foreground pl-8 pr-2 py-2 font-mono text-sm outline-none"
          />
        </div>
        <div className="inline-flex border border-foreground/40 self-start">
          {(["all", "lost", "found"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-2 font-mono text-[11px] uppercase tracking-widest border-r border-foreground/40 last:border-r-0 ${tab === t ? "bg-foreground text-background" : ""}`}
            >
              {t} <span className="opacity-60">{counts[t]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 && (
          <div className="col-span-full border border-dashed border-foreground/40 p-12 text-center italic text-muted-foreground">
            No posts yet. Be the first to post.
          </div>
        )}
        {filtered.map((p, i) => (
          <Link
            key={p.id}
            to="/lost-found/$id"
            params={{ id: p.id }}
            className="border border-foreground bg-card p-4 flex flex-col hover:bg-foreground hover:text-background transition-colors group"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[10px] text-muted-foreground group-hover:text-background/60">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono text-[10px] uppercase tracking-widest px-1.5 py-0.5 ${
                    p.post_type === "lost"
                      ? "bg-primary text-primary-foreground"
                      : "bg-foreground text-background group-hover:bg-background group-hover:text-foreground"
                  }`}
                >
                  {p.post_type}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest border border-foreground/40 group-hover:border-background/40 px-1.5 py-0.5">
                  {p.species}
                </span>
              </div>
            </div>
            <p className="mt-3 text-sm line-clamp-3 leading-snug">{p.description}</p>
            <div className="mt-auto pt-3 space-y-1 font-mono text-[11px] text-muted-foreground group-hover:text-background/70">
              <div className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {p.location_text}</div>
              {p.contact_phone && (
                <div className="flex items-center gap-1"><Phone className="h-3 w-3" /> {p.contact_phone}</div>
              )}
              <div className="uppercase tracking-widest text-[10px]">
                {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })} · {p.status}
                {p.last_seen_at && ` · seen ${formatDistanceToNow(new Date(p.last_seen_at), { addSuffix: true })}`}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-start md:items-center justify-center p-4 overflow-y-auto" onClick={() => setOpen(false)}>
          <div className="bg-background border-2 border-foreground max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="absolute top-3 right-3 p-1 hover:bg-foreground hover:text-background"><X className="w-4 h-4" /></button>
            <div className="eyebrow">Compose · Notice</div>
            <h2 className="text-3xl mt-1">Post a notice</h2>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Type">
                  <select name="post_type" defaultValue="lost" className="w-full border border-foreground/40 px-2 py-2 font-mono text-sm bg-transparent">
                    <option value="lost">Lost — I lost my pet</option>
                    <option value="found">Found — I found an animal</option>
                  </select>
                </Field>
                <Field label="Species">
                  <select name="species" defaultValue="Dog" className="w-full border border-foreground/40 px-2 py-2 font-mono text-sm bg-transparent">
                    {SPECIES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Description">
                <textarea name="description" rows={3} required placeholder="Breed, color, distinctive markings, collar, microchip" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
              </Field>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Location">
                  <input name="location_text" required placeholder="Area, neighborhood, city" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
                </Field>
                <Field label="Last seen">
                  <input name="last_seen_at" type="datetime-local" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
                </Field>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Your name (optional)">
                  <input name="contact_name" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
                </Field>
                <Field label="Phone">
                  <input name="contact_phone" placeholder="+91 98…" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
                </Field>
              </div>
              <Field label="Best contact (shown publicly)">
                <input name="contact" required placeholder="Phone or email" className="w-full border border-foreground/40 px-2 py-2 text-sm bg-transparent" />
              </Field>
              <Field label="Photo">
                <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full border border-foreground/40 px-2 py-2 font-mono text-xs" />
              </Field>
              <button type="submit" className="w-full bg-primary text-primary-foreground py-3 font-mono text-sm uppercase tracking-widest hover:opacity-90">
                Publish notice
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="font-mono text-[10px] uppercase tracking-widest mb-1.5">{label}</div>
      {children}
    </label>
  );
}
