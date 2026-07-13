import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, AlertTriangle, Shield, Ban, Package } from "lucide-react";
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
  const guide = FIRST_AID.find(g => g.species === species) ?? null;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6 max-w-3xl w-full mx-auto">
      <div className="flex items-center gap-3">
        <Link to="/" className="p-2 -ml-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="font-bold text-xl text-[#1F2937] dark:text-white">Until help arrives</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Calm, practical steps for the first 10 minutes</p>
        </div>
      </div>

      <div className="bg-[#FFF3E8] border border-[#F4A261]/45 rounded-lg p-3.5 text-[#8A4B12] text-sm flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
        Prioritize your safety first. If the animal is aggressive or wildlife is involved, keep distance and wait for trained responders.
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col gap-2">
        <label htmlFor="species" className="text-sm font-medium text-slate-700 dark:text-slate-300">Animal type</label>
        <select
          id="species"
          value={species}
          onChange={e => setSpecies(e.target.value)}
          className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2A9D8F]/25 focus:border-[#2A9D8F]"
        >
          {SPECIES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {guide ? (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            <GuideCard icon={<Shield className="w-4 h-4 text-[#2A9D8F]" />} title="Do now" items={guide.urgent ?? []} />
            <GuideCard icon={<Ban className="w-4 h-4 text-[#E63946]" />} title="Avoid" items={guide.avoid ?? []} />
            <GuideCard icon={<Package className="w-4 h-4 text-slate-600" />} title="Useful items" items={guide.supplies ?? []} />
          </div>
          <div className="bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg p-4 text-sm text-slate-700 dark:text-slate-300">
            If possible, submit a rescue report immediately so responders can locate you faster.
            <Link to="/report" className="ml-1 text-[#E63946] font-semibold hover:underline">Open report form</Link>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-500">No guidance available for this species yet.</p>
      )}
    </motion.div>
  );
}

function GuideCard({ icon, title, items }: { icon: React.ReactNode; title: string; items: string[] }) {
  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
        {icon} {title}
      </h2>
      <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
        {items.map(i => <li key={i}>• {i}</li>)}
      </ul>
    </section>
  );
}
