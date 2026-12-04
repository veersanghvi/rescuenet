import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SignedPhoto } from "@/components/signed-photo";
import { getLostFoundToken } from "@/lib/recent-tokens";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Phone, Share2, Check } from "lucide-react";
import { format } from "date-fns";

const PUBLIC_COLS =
  "id, post_type, species, description, location_text, contact, contact_name, contact_phone, photo_url, status, last_seen_at, created_at";

const postQuery = (id: string) =>
  queryOptions({
    queryKey: ["lost_found", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lost_found")
        .select(PUBLIC_COLS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Post not found");
      return data;
    },
  });

export const Route = createFileRoute("/lost-found/$id")({
  head: () => ({ meta: [{ title: "Lost & found post — rescuenear.me" }] }),
  loader: ({ context, params }) => {
    context.queryClient.ensureQueryData(postQuery(params.id));
  },
  component: PostDetail,
});

function PostDetail() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(postQuery(id));
  const [canManage, setCanManage] = useState(false);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    setOwnerToken(getLostFoundToken(id));
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      setCanManage(Boolean(r?.some((x) => x.role === "admin" || x.role === "volunteer")));
    });
  }, [id]);

  const updateStatus = async (status: "open" | "reunited" | "closed") => {
    if (canManage) {
      const { error } = await supabase.from("lost_found").update({ status }).eq("id", data.id);
      if (error) return toast.error(error.message);
    } else if (ownerToken) {
      const { data: ok, error } = await (
        supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: boolean | null; error: { message: string } | null }>
      )("update_lost_found_by_token", { _id: data.id, _token: ownerToken, _status: status });
      if (error || !ok) return toast.error(error?.message || "Could not update status");
    }
    toast.success("Status updated");
    qc.invalidateQueries({ queryKey: ["lost_found", id] });
  };

  const share = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success("Link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-3xl w-full pb-12">
      <Link
        to="/lost-found"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Lost &amp; Found
      </Link>

      <div className="mt-4 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            className={
              data.post_type === "lost"
                ? "bg-primary text-primary-foreground"
                : "bg-warning/15 text-warning border border-warning/30"
            }
          >
            {data.post_type.toUpperCase()}
          </Badge>
          <Badge variant="outline">{data.species}</Badge>
          <Badge
            variant="outline"
            className={
              data.status === "reunited" ? "border-success/40 text-success bg-success/10" : ""
            }
          >
            {data.status}
          </Badge>
        </div>

        <h1 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
          {data.species} {data.post_type}
        </h1>
        <p className="mt-3 whitespace-pre-wrap text-sm sm:text-base text-foreground/90 leading-relaxed">
          {data.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-primary" /> {data.location_text}
          </span>
          <span>·</span>
          <span>Posted {format(new Date(data.created_at), "PPp")}</span>
        </div>

        {data.photo_url && (
          <div className="mt-5">
            <SignedPhoto
              path={data.photo_url}
              alt={`${data.species} ${data.post_type}`}
              className="w-full max-h-96 object-cover rounded-lg border border-border"
            />
          </div>
        )}

        <div className="mt-6 rounded-xl bg-primary/5 border border-primary/25 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-primary shrink-0" />
            <div>
              <div className="text-xs text-muted-foreground">
                Contact{data.contact_name ? ` (${data.contact_name})` : ""}
              </div>
              <div className="font-semibold text-sm">{data.contact_phone || data.contact}</div>
            </div>
          </div>
          {data.contact_phone && (
            <a
              href={`tel:${data.contact_phone}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 h-9 text-xs font-semibold hover:brightness-110"
            >
              <Phone className="w-3.5 h-3.5" /> Call now
            </a>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-border flex flex-wrap items-center gap-3">
          {(canManage || ownerToken) && (
            <Select
              value={data.status}
              onValueChange={(v) => updateStatus(v as "open" | "reunited" | "closed")}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Update status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Still open</SelectItem>
                <SelectItem value="reunited">Reunited</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" onClick={share}>
            {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Share2 className="w-4 h-4 mr-1.5" />}
            {copied ? "Copied" : "Share link"}
          </Button>
        </div>
      </div>
    </div>
  );
}
