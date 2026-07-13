import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SPECIES } from "@/lib/rescue-data";
import { uploadCasePhoto } from "@/lib/photos";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Plus, MapPin, Search, Phone } from "lucide-react";
import { z } from "zod";

const lfQuery = queryOptions({
  queryKey: ["lost_found"],
  queryFn: async () => {
    const { data, error } = await supabase.from("lost_found").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/lost-found")({
  head: () => ({
    meta: [
      { title: "Lost & found pets — Rescuenet" },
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
    .filter(p => tab === "all" ? true : p.post_type === tab)
    .filter(p => !q || `${p.description} ${p.location_text} ${p.species}`.toLowerCase().includes(q.toLowerCase()));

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
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Lost & found</h1>
          <p className="text-sm text-muted-foreground">Help reunite pets with their families.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary text-primary-foreground shadow-urgent"><Plus className="mr-2 h-4 w-4" />New post</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Post a lost or found animal</DialogTitle></DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Type</Label>
                  <Select name="post_type" defaultValue="lost">
                    <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lost">Lost — I lost my pet</SelectItem>
                      <SelectItem value="found">Found — I found an animal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Species</Label>
                  <Select name="species" defaultValue="Dog">
                    <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                    <SelectContent>{SPECIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Description</Label>
                <Textarea name="description" rows={3} required placeholder="Breed, color, distinctive markings, collar, microchip" className="mt-2" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Location</Label>
                  <Input name="location_text" required placeholder="Area, neighborhood, city" className="mt-2" />
                </div>
                <div>
                  <Label>Last seen</Label>
                  <Input name="last_seen_at" type="datetime-local" className="mt-2" />
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Your name</Label>
                  <Input name="contact_name" placeholder="Optional" className="mt-2" />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input name="contact_phone" placeholder="e.g. +91 98…" className="mt-2" />
                </div>
              </div>
              <div>
                <Label>Best contact (shown publicly)</Label>
                <Input name="contact" required placeholder="Phone or email" className="mt-2" />
              </div>
              <div>
                <Label>Photo</Label>
                <Input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-2" />
              </div>
              <Button type="submit" className="w-full bg-primary text-primary-foreground">Publish post</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr,auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" className="pl-9" />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-6">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="lost">Lost</TabsTrigger>
          <TabsTrigger value="found">Found</TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-border bg-muted/30 p-12 text-center text-muted-foreground">
                No posts yet. Be the first to post.
              </div>
            )}
            {filtered.map(p => (
              <Link key={p.id} to="/lost-found/$token" params={{ token: p.post_token }} className="rounded-xl border border-border bg-card p-4 hover:border-primary transition-colors">
                <div className="flex items-center justify-between">
                  <Badge className={p.post_type === "lost" ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"}>
                    {p.post_type.toUpperCase()}
                  </Badge>
                  <Badge variant="outline">{p.species}</Badge>
                </div>
                <p className="mt-3 text-sm line-clamp-3">{p.description}</p>
                <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />{p.location_text}
                </div>
                {p.contact_phone && (
                  <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Phone className="h-3 w-3" />{p.contact_phone}
                  </div>
                )}
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })} · {p.status}
                  {p.last_seen_at && ` · seen ${formatDistanceToNow(new Date(p.last_seen_at), { addSuffix: true })}`}
                </div>
              </Link>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
