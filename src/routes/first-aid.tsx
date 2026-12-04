import { PageHeader } from "@/components/page-header";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, Shield, Ban, Package, Siren, Phone } from "lucide-react";
import { FIRST_AID, SPECIES } from "@/lib/rescue-data";

export const Route = createFileRoute("/first-aid")({
  head: () => ({
    meta: [
      { title: "First aid — rescuenear.me" },
      {
        name: "description",
        content:
          "Calm, practical first-aid steps for injured animals — dogs, cats, cows, birds, reptiles, and wildlife.",
      },
    ],
  }),
  component: FirstAid,
});

function FirstAid() {
  const [species, setSpecies] = useState<string>(SPECIES[0] ?? "Dog");
  const guide = FIRST_AID.find((g) => g.species === species) ?? FIRST_AID[0];

  return (
    <div className="max-w-4xl mx-auto w-full pb-12">
      <PageHeader
        eyebrow="First Aid"
        title="Until help arrives"
        description="Calm, practical steps for the first ten minutes while a rescue team is on the way."
      />

      <div className="mt-6 rounded-xl border border-warning/40 bg-warning/10 p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-warning" />
        <p className="text-sm text-foreground/90">
          Prioritize your own safety first. If the animal is frightened, aggressive, or wild, keep a
          safe distance and wait for trained responders.
        </p>
      </div>

      {/* Species tabs */}
      <div
        className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Animal species first aid"
      >
        {SPECIES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={species === s}
            onClick={() => setSpecies(s)}
            className={`shrink-0 px-3.5 h-9 rounded-full text-xs font-medium border transition-colors ${
              species === s
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground border-border hover:border-foreground/40 hover:bg-secondary"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {guide && (
        <div className="mt-6 space-y-6">
          {guide.summary && (
            <p className="text-base sm:text-lg text-muted-foreground">{guide.summary}</p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <GuideCard
              title="Do now"
              tone="success"
              icon={<Shield className="w-4 h-4" />}
              items={guide.urgent}
            />
            <GuideCard
              title="Avoid"
              tone="danger"
              icon={<Ban className="w-4 h-4" />}
              items={guide.avoid}
            />
            <GuideCard
              title="Useful items"
              tone="neutral"
              icon={<Package className="w-4 h-4" />}
              items={guide.supplies}
            />
          </div>

          {guide.emergency.length > 0 && (
            <div className="rounded-xl border border-primary/40 bg-primary/5 p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Siren className="w-4 h-4" /> Call a vet immediately if you see
              </div>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-sm">
                {guide.emergency.map((e) => (
                  <li key={e} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                    <span>{e}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-dashed border-border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm sm:text-base font-medium">
              Ready to dispatch help? File a rescue report or call a nearby NGO right away.
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/report"
                className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 h-10 text-xs font-semibold hover:brightness-110"
              >
                <Siren className="w-3.5 h-3.5" /> Open Report Form
              </Link>
              <Link
                to="/ngos"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background hover:bg-secondary px-4 h-10 text-xs font-medium"
              >
                <Phone className="w-3.5 h-3.5 text-primary" /> Find NGO
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GuideCard({
  title,
  items,
  icon,
  tone,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  tone: "success" | "danger" | "neutral";
}) {
  const badgeCls =
    tone === "success"
      ? "text-success bg-success/10 border-success/30"
      : tone === "danger"
        ? "text-primary bg-primary/10 border-primary/30"
        : "text-foreground bg-secondary border-border";

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${badgeCls}`}
        >
          {icon} {title}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{items.length} steps</span>
      </div>
      <ol className="mt-4 space-y-3 text-sm">
        {items.map((i, idx) => (
          <li key={i} className="grid grid-cols-[20px_1fr] gap-2 items-baseline">
            <span className="font-mono text-xs text-muted-foreground">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <span className="leading-relaxed text-foreground/90">{i}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
