import { createFileRoute } from "@tanstack/react-router";
import { FIRST_AID } from "@/lib/rescue-data";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HeartPulse, Shield, Ban, Package, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/first-aid")({
  head: () => ({
    meta: [
      { title: "Animal first aid — Rescuenet" },
      { name: "description", content: "Species-specific first aid: urgent steps, what to avoid, supplies, and red flags." },
    ],
  }),
  component: FirstAid,
});

function FirstAid() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-md bg-primary text-primary-foreground">
          <HeartPulse className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Until help arrives</h1>
          <p className="text-sm text-muted-foreground">Calm, practical steps for the first 10 minutes. Not a substitute for a vet.</p>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
        <div className="flex gap-2 font-semibold text-primary"><AlertTriangle className="h-4 w-4" />Prioritize your safety first.</div>
        <p className="mt-1 text-foreground/80">If the animal is aggressive or wildlife is involved, keep distance and wait for trained responders.</p>
      </div>

      <Accordion type="single" collapsible defaultValue="dog" className="mt-6">
        {FIRST_AID.map(item => (
          <AccordionItem key={item.slug} value={item.slug} className="border-border">
            <AccordionTrigger className="text-left">
              <div>
                <div className="font-display text-lg">{item.species}</div>
                <div className="text-xs text-muted-foreground font-normal">{item.summary}</div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-success/30 bg-success/5 p-4">
                  <div className="flex items-center gap-2 font-semibold text-success"><Shield className="h-4 w-4" />Do now</div>
                  <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                    {item.urgent.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                  <div className="flex items-center gap-2 font-semibold text-destructive"><Ban className="h-4 w-4" />Avoid</div>
                  <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                    {item.avoid.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <div className="flex items-center gap-2 font-semibold"><Package className="h-4 w-4" />Grab if you can</div>
                  <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                    {item.supplies.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
                <div className="flex items-center gap-2 font-semibold text-primary"><AlertTriangle className="h-4 w-4" />Emergency signs — get help immediately</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.emergency.map((e, i) => <span key={i} className="text-xs rounded-full bg-primary/10 text-primary px-2 py-1">{e}</span>)}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
