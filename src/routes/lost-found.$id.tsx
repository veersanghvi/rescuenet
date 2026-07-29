import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getSignedPhotoUrl } from "@/lib/photos";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { format } from "date-fns";

const PUBLIC_COLS = "id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at";

const postQuery = (id: string) => queryOptions({
  queryKey: ["lost_found", id],
  queryFn: async () => {
    const { data, error } = await supabase.from("lost_found").select(PUBLIC_COLS).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("not found");
    return data;
  },
});

export const Route = createFileRoute("/lost-found/$id")({
  head: () => ({ meta: [{ title: "Lost & found post — Rescuenet" }] }),
  loader: ({ context, params }) => { context.queryClient.ensureQueryData(postQuery(params.id)); },
  component: PostDetail,
});

function PostDetail() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(postQuery(id));
  const [photo, setPhoto] = useState<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (data.photo_url) getSignedPhotoUrl(data.photo_url).then(setPhoto);
  }, [data.photo_url]);

  const updateStatus = async (status: "open" | "reunited" | "closed") => {
    const { error } = await supabase.from("lost_found").update({ status }).eq("id", data.id);
    if (error) return toast.error(error.message);
    toast.success("Status updated");
    qc.invalidateQueries({ queryKey: ["lost_found", id] });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/lost-found" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to board
      </Link>
      <div className="mt-4 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <Badge className={data.post_type === "lost" ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"}>
            {data.post_type.toUpperCase()}
          </Badge>
          <Badge variant="outline">{data.species}</Badge>
          <Badge variant="outline">{data.status}</Badge>
        </div>
        <h1 className="mt-3 font-display text-2xl">{data.species} {data.post_type}</h1>
        <p className="mt-3 whitespace-pre-wrap text-foreground/90">{data.description}</p>
        <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{data.location_text}</div>
        <div className="mt-2 text-xs text-muted-foreground">Posted {format(new Date(data.created_at), "PPp")}</div>
        {photo && <img src={photo} alt="post" className="mt-4 w-full max-h-96 object-cover rounded-lg border border-border" />}
        <div className="mt-6 flex items-center gap-2 rounded-lg bg-primary/5 border border-primary/30 p-3">
          <Phone className="h-4 w-4 text-primary" />
          <div className="font-medium">{data.contact}</div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Select onValueChange={(v) => updateStatus(v as "open" | "reunited" | "closed")}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Update status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Still open</SelectItem>
              <SelectItem value="reunited">Reunited 🎉</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success("Link copied"); }}>
            Share link
          </Button>
        </div>
      </div>
    </div>
  );
}
