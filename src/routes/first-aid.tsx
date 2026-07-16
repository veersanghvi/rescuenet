import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Shield, Ban, Package, Siren } from "lucide-react";
import { FIRST_AID, SPECIES } from "@/lib/rescue-data";

export const Route = createFileRoute("/first-aid")({
  head: () => ({
    meta: [
      { title: "Until help arrives — first aid | rescuenear.me" },
      { name: "description", content: "Calm, practical first-aid steps for injured animals — dogs, cats, birds, and wildlife." },
    ],
  }),
  component: FirstAid,
});

function FirstAid() {
  const [species, setSpecies] = useState<string>(SPECIES[0] ?? "Dog");
  const guide = FIRST_AID.find((g) => g.species === species) ?? null;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto">
      <div className="border-t-4 border-foreground pt-3">
        <div className="eyebrow">Manual · Field first-aid</div>
        <h1 className="font-serif text-5xl md:text-6xl mt-1 leading-none">Until help arrives.</h1>
        <p className="text-sm text-muted-foreground mt-2">Calm, practical steps for the first ten minutes.</p>
      </div>

      <div className="mt-6 border border-[color:var(--color-warning)] bg-[color:var(--color-warning)]/10 p-4 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[color:var(--color-warning)]" />
        <p className="text-sm">
          Prioritize your safety first. If the animal is aggressive or wildlife is involved, keep distance and wait for trained responders.
        </p>
      </div>

      {/* Species tabs */}
      <div className="mt-6 border-y border-foreground py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground shrink-0 pr-2 border-r border-foreground/30">
          Species
        </span>
        {SPECIES.map((s) => (
          <button
            key={s}
            onClick={() => setSpecies(s)}
            className={`shrink-0 px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest border transition-colors ${
              species === s ? "bg-foreground text-background border-foreground" : "border-foreground/30 hover:border-foreground"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {guide ? (
        <>
          {guide.summary && <p className="mt-4 font-serif text-xl italic text-muted-foreground">{guide.summary}</p>}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <GuideCard chapter="I" title="Do now" tone="success" icon={<Shield className="w-4 h-4" />} items={guide.urgent ?? []} />
            <GuideCard chapter="II" title="Avoid" tone="danger" icon={<Ban className="w-4 h-4" />} items={guide.avoid ?? []} />
            <GuideCard chapter="III" title="Useful items" tone="neutral" icon={<Package className="w-4 h-4" />} items={guide.supplies ?? []} />
          </div>

          {guide.emergency && guide.emergency.length > 0 && (
            <div className="mt-6 border-2 border-[color:var(--color-primary)] p-5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[color:var(--color-primary)] flex items-center gap-1">
                <Siren className="w-3 h-3" /> Call a vet immediately if you see
              </div>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2 text-sm">
                {guide.emergency.map((e) => (
                  <li key={e} className="flex items-baseline gap-2">
                    <span className="text-[color:var(--color-primary)]">■</span> {e}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 border border-dashed border-foreground/50 p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="font-serif text-lg">
              If you can, file the rescue report now — responders locate you faster.
            </div>
            <Link to="/report" className="inline-flex items-center gap-2 bg-[color:var(--color-primary)] text-white px-4 py-2 font-mono text-xs uppercase tracking-widest hover:opacity-90">
              <Siren className="w-3.5 h-3.5" /> Open report form
            </Link>
          </div>
        </>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">No guidance available for this species yet.</p>
      )}
    </motion.div>
  );
}

function GuideCard({
  chapter,
  title,
  items,
  icon,
  tone,
}: {
  chapter: string;
  title: string;
  items: string[];
  icon: React.ReactNode;
  tone: "success" | "danger" | "neutral";
}) {
  const accent =
    tone === "success" ? "var(--color-success)" : tone === "danger" ? "var(--color-primary)" : "var(--color-foreground)";
  return (
    <section className="border border-foreground bg-card p-4">
      <div className="flex items-baseline justify-between border-b border-foreground pb-2">
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Ch. {chapter}</div>
        <div className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest" style={{ color: accent as string }}>
          {icon} {title}
        </div>
      </div>
      <ol className="mt-3 space-y-2 text-sm">
        {items.map((i, idx) => (
          <li key={i} className="grid grid-cols-[auto_1fr] gap-2 items-baseline">
            <span className="font-mono text-[10px] text-muted-foreground">{String(idx + 1).padStart(2, "0")}</span>
            <span>{i}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
