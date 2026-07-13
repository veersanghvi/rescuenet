import { createFileRoute } from "@tanstack/react-router";
import { FIRST_AID } from "@/lib/rescue-data";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HeartPulse, Check, X, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/first-aid")({
  head: () => ({
    meta: [
      { title: "Animal first aid — Rescuenet" },
      { name: "description", content: "Species-specific first aid: what to do, what to avoid, and when to rush to a vet." },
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
          <h1 className="font-display text-3xl md:text-4xl">First aid guidance</h1>
          <p className="text-sm text-muted-foreground">Species-specific do's, don'ts, and red flags. Not a substitute for veterinary care.</p>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
        <div className="flex gap-2 font-semibold text-primary"><AlertTriangle className="h-4 w-4" />When in doubt, call a vet or NGO first.</div>
        <p className="mt-1 text-foreground/80">These are general steps for the minutes before help arrives — always defer to a trained rescuer or veterinarian.</p>
      </div>

      <Accordion type="single" collapsible className="mt-6">
        {FIRST_AID.map(item => (
          <AccordionItem key={item.slug} value={item.slug} className="border-border">
            <AccordionTrigger className="text-left">
              <div>
                <div className="font-display text-lg">{item.species}</div>
                <div className="text-xs text-muted-foreground font-normal">{item.summary}</div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-success/30 bg-success/5 p-4">
                  <div className="flex items-center gap-2 font-semibold text-success"><Check className="h-4 w-4" />Do</div>
                  <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                    {item.do.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                  <div className="flex items-center gap-2 font-semibold text-destructive"><X className="h-4 w-4" />Don't</div>
                  <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                    {item.dont.map((d, i) => <li key={i}>{d}</li>)}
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
