import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Siren, MapPin, Users, PawPrint, HeartPulse, Activity, ArrowRight } from "lucide-react";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const statsQuery = queryOptions({
  queryKey: ["home-stats"],
  queryFn: async () => {
    const [cases, open, ngos] = await Promise.all([
      supabase.from("cases").select("id", { count: "exact", head: true }),
      supabase.from("cases").select("id", { count: "exact", head: true }).in("status", ["reported", "assigned", "in_progress"]),
      supabase.from("ngos").select("id", { count: "exact", head: true }),
    ]);
    return {
      total: cases.count ?? 0,
      open: open.count ?? 0,
      ngos: ngos.count ?? 0,
    };
  },
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rescuenet — Report animal emergencies in seconds" },
      { name: "description", content: "Report injured animals, track cases live, find nearby NGOs, and reunite lost pets. Free, open, and built for volunteers." },
    ],
  }),
  loader: ({ context }) => { context.queryClient.ensureQueryData(statsQuery); },
  component: Home,
});

function Home() {
  const { data: stats } = useSuspenseQuery(statsQuery);
  return (
    <>
      <section className="relative overflow-hidden bg-secondary text-secondary-foreground">
        <div className="absolute inset-0 opacity-10 stripe-warning" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 md:py-28">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-sm font-bold uppercase tracking-widest text-primary">
            <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
            Emergency response network
          </div>
          <h1 className="mt-6 font-display text-5xl md:text-7xl leading-[0.95] max-w-3xl">
            When an animal needs help, <span className="text-primary">every second counts.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-xl md:text-2xl text-secondary-foreground/95 leading-relaxed">
            Report an emergency in under a minute. Track the rescue with a private code. Coordinate with volunteers and NGOs nearby.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/report">
              <Button size="lg" className="bg-primary text-primary-foreground hover:opacity-90 shadow-urgent text-lg font-bold h-14 px-8">
                <Siren className="mr-2 h-6 w-6" /> Report rescue now
              </Button>
            </Link>
            <Link to="/track">
              <Button size="lg" variant="outline" className="border-2 border-secondary-foreground/40 text-secondary-foreground hover:bg-secondary-foreground/10 text-lg font-bold h-14 px-8">
                Track a case
              </Button>
            </Link>
          </div>
          <div className="mt-14 grid grid-cols-3 gap-6 max-w-xl">
            <Stat label="Cases opened" value={stats.total} />
            <Stat label="Active now" value={stats.open} accent />
            <Stat label="Partner NGOs" value={stats.ngos} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="font-display text-3xl md:text-4xl">How it works</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Step n={1} icon={Siren} title="Report" desc="Snap a photo, drop a location, describe what you see. No account needed." />
          <Step n={2} icon={Activity} title="Track" desc="You get a private token. Follow every update as volunteers respond." />
          <Step n={3} icon={PawPrint} title="Rescue" desc="Nearest NGO or trained volunteer is notified and takes over the case." />
        </div>
      </section>

      <section className="bg-muted/50 border-y border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 grid gap-8 md:grid-cols-2 items-center">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-primary">NGO directory</div>
            <h2 className="mt-2 font-display text-3xl md:text-4xl">Find the right responder, fast.</h2>
            <p className="mt-4 text-lg text-muted-foreground max-w-md leading-relaxed">
              Search rescue organizations by species — from stray dogs to wildlife raptors — filter by city and see who to call.
            </p>
            <div className="mt-6 flex gap-3">
              <Link to="/ngos"><Button variant="secondary" className="text-base font-semibold h-12 px-5"><MapPin className="mr-2 h-5 w-5" /> Browse NGOs</Button></Link>
              <Link to="/first-aid"><Button variant="outline" className="text-base font-semibold h-12 px-5"><HeartPulse className="mr-2 h-5 w-5" /> First aid</Button></Link>
            </div>
          </div>
          <div className="rounded-xl border-2 border-border bg-card p-6 shadow-urgent">
            <div className="flex items-center gap-3">
              <Users className="h-10 w-10 text-primary shrink-0" />
              <div>
                <div className="font-display text-xl">Volunteer with us</div>
                <div className="text-base text-muted-foreground">Sign in and get assigned to nearby cases in real time.</div>
              </div>
            </div>
            <Link to="/auth" className="mt-4 inline-flex items-center text-base font-bold text-primary hover:underline">
              Sign in as volunteer <ArrowRight className="ml-1 h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="rounded-2xl bg-emergency text-primary-foreground p-8 md:p-12 shadow-urgent relative overflow-hidden">
          <h2 className="font-display text-3xl md:text-4xl max-w-2xl">See an animal in distress right now?</h2>
          <p className="mt-3 max-w-xl text-lg text-primary-foreground/95">Reporting takes under 60 seconds. You don't need an account.</p>
          <Link to="/report">
            <Button size="lg" className="mt-6 bg-secondary text-secondary-foreground hover:opacity-90 text-lg font-bold h-14 px-8">
              <Siren className="mr-2 h-6 w-6" /> Start a report
            </Button>
          </Link>
        </div>
      </section>
    </>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <div className={`font-display text-4xl md:text-5xl ${accent ? "text-primary" : ""}`}>{value}</div>
      <div className="mt-2 text-sm font-semibold uppercase tracking-wider text-secondary-foreground/80">{label}</div>
    </div>
  );
}

function Step({ n, icon: Icon, title, desc }: { n: number; icon: React.ComponentType<{ className?: string }>; title: string; desc: string }) {
  return (
    <div className="rounded-xl border-2 border-border bg-card p-7">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-md bg-primary/10 text-primary font-display text-xl">{n}</span>
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <div className="mt-4 font-display text-2xl">{title}</div>
      <p className="mt-2 text-base text-muted-foreground leading-relaxed">{desc}</p>
    </div>
  );
}
