import { Link } from "@tanstack/react-router";
import { Siren } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary text-secondary-foreground">
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2 font-display text-lg">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
              <Siren className="h-5 w-5" />
            </span>
            RESCUENET
          </div>
          <p className="mt-3 max-w-sm text-base text-secondary-foreground/85 leading-relaxed">
            An open platform for reporting animal emergencies, coordinating rescues, and reuniting lost pets. If an animal is in immediate danger, please also call your local emergency line.
          </p>
        </div>
        <div>
          <div className="text-sm font-bold uppercase tracking-wider text-secondary-foreground/70">Act</div>
          <ul className="mt-3 space-y-2 text-base font-medium">
            <li><Link to="/report" className="hover:text-primary">Report a rescue</Link></li>
            <li><Link to="/track" className="hover:text-primary">Track a case</Link></li>
            <li><Link to="/lost-found" className="hover:text-primary">Lost & found</Link></li>
          </ul>
        </div>
        <div>
          <div className="text-sm font-bold uppercase tracking-wider text-secondary-foreground/70">Learn</div>
          <ul className="mt-3 space-y-2 text-base font-medium">
            <li><Link to="/first-aid" className="hover:text-primary">First aid</Link></li>
            <li><Link to="/ngos" className="hover:text-primary">Find NGOs</Link></li>
            <li><Link to="/cases" className="hover:text-primary">Active cases</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-secondary-foreground/10 py-4 text-center text-sm text-secondary-foreground/70">
        © {new Date().getFullYear()} Rescuenet. Built for the animals.
      </div>
    </footer>
  );
}
