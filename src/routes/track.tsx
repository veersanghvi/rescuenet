import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Track your rescue case — Rescuenet" },
      { name: "description", content: "Enter your private token to see live updates on the animal you reported." },
    ],
  }),
  component: Track,
});

function Track() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const token = (new FormData(e.currentTarget).get("token") as string || "").trim();
    if (!token) return toast.error("Enter your tracking token");
    setLoading(true);
    const { data, error } = await supabase.from("cases").select("id").eq("reporter_token", token).maybeSingle();
    setLoading(false);
    if (error || !data) return toast.error("No case found for that token");
    nav({ to: "/cases/$id", params: { id: data.id }, search: { token } });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="text-center">
        <span className="inline-grid h-12 w-12 place-items-center rounded-md bg-primary/10 text-primary">
          <KeyRound className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-display text-3xl">Track your rescue</h1>
        <p className="mt-2 text-sm text-muted-foreground">Paste the private token you received when you reported the case.</p>
      </div>
      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-xl border border-border bg-card p-6">
        <div>
          <Label htmlFor="token">Reporter token</Label>
          <Input id="token" name="token" placeholder="e.g. 7f3a2b91c…" className="mt-2 font-mono" required />
        </div>
        <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground">
          {loading ? "Looking up…" : "Open case"}
        </Button>
      </form>
    </div>
  );
}
