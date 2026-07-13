import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { SPECIES } from "@/lib/rescue-data";
import { uploadCasePhoto } from "@/lib/photos";
import { Siren, MapPin, Loader2 } from "lucide-react";

const schema = z.object({
  species: z.string().min(1),
  description: z.string().trim().min(10, "Please describe what you see (10+ chars)").max(1000),
  location_text: z.string().trim().min(3, "Add a location").max(300),
  reporter_name: z.string().trim().max(100).optional().or(z.literal("")),
  reporter_contact: z.string().trim().max(100).optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "critical"]),
});

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report a rescue — Rescuenet" },
      { name: "description", content: "Report an injured or stranded animal in under a minute. Get a private tracking token." },
    ],
  }),
  component: Report,
});

function Report() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const getLocation = () => {
    if (!navigator.geolocation) return toast.error("Geolocation not supported");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.success("Location captured");
      },
      () => toast.error("Couldn't get location"),
    );
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      const form = new FormData(e.currentTarget);
      const parsed = schema.safeParse(Object.fromEntries(form));
      if (!parsed.success) {
        toast.error(parsed.error.issues[0].message);
        return;
      }
      let photo_path: string | null = null;
      if (file) {
        photo_path = await uploadCasePhoto(file);
        if (!photo_path) toast.warning("Photo upload failed — case will be created without photo");
      }
      const { data, error } = await supabase
        .from("cases")
        .insert({
          species: parsed.data.species,
          description: parsed.data.description,
          location_text: parsed.data.location_text,
          reporter_name: parsed.data.reporter_name || null,
          reporter_contact: parsed.data.reporter_contact || null,
          priority: parsed.data.priority,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          photo_url: photo_path,
        })
        .select("id, reporter_token")
        .single();
      if (error) throw error;
      toast.success("Rescue case created — save your tracking token!");
      nav({ to: "/cases/$id", params: { id: data.id }, search: { token: data.reporter_token } });
    } catch (err) {
      console.error(err);
      toast.error("Could not create case. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground">
          <Siren className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl">Report a rescue</h1>
          <p className="text-sm text-muted-foreground">You'll get a private token to track progress.</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Species *</Label>
            <Select name="species" defaultValue="Dog">
              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
              <SelectContent>{SPECIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Priority *</Label>
            <Select name="priority" defaultValue="medium">
              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High — needs help today</SelectItem>
                <SelectItem value="critical">Critical — life-threatening</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="description">What's happening? *</Label>
          <Textarea id="description" name="description" rows={4} placeholder="Injured, bleeding from left leg, unable to walk. Near the market entrance." className="mt-2" required />
        </div>

        <div>
          <Label htmlFor="location_text">Location *</Label>
          <div className="mt-2 flex gap-2">
            <Input id="location_text" name="location_text" placeholder="Street, landmark, city" required />
            <Button type="button" variant="outline" onClick={getLocation}>
              <MapPin className="h-4 w-4" />
            </Button>
          </div>
          {coords && <p className="mt-1 text-xs text-muted-foreground">GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}</p>}
        </div>

        <div>
          <Label htmlFor="photo">Photo (optional but helpful)</Label>
          <Input id="photo" type="file" accept="image/*" capture="environment" onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-2" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="reporter_name">Your name (optional)</Label>
            <Input id="reporter_name" name="reporter_name" maxLength={100} className="mt-2" />
          </div>
          <div>
            <Label htmlFor="reporter_contact">Phone / email (optional)</Label>
            <Input id="reporter_contact" name="reporter_contact" maxLength={100} className="mt-2" />
          </div>
        </div>

        <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground shadow-urgent h-12 text-base">
          {loading ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Submitting…</> : <><Siren className="mr-2 h-5 w-5" />Submit rescue case</>}
        </Button>
      </form>
    </div>
  );
}
