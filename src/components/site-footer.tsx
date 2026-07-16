import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="border-t-4 border-foreground mt-16 bg-background relative z-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        <div className="col-span-2 md:col-span-1">
          <div className="font-serif text-2xl text-foreground normal-case tracking-normal leading-none">
            rescuenear<span className="text-[color:var(--color-primary)]">.</span>me
          </div>
          <div className="mt-2">Est. 2026 · India</div>
          <div className="mt-1">Vol. I</div>
        </div>
        <div>
          <div className="text-foreground mb-2">Report</div>
          <Link to="/report" className="block hover:text-foreground py-0.5">Emergency form</Link>
          <Link to="/track" className="block hover:text-foreground py-0.5">Track a case</Link>
          <Link to="/cases" className="block hover:text-foreground py-0.5">Recent cases</Link>
        </div>
        <div>
          <div className="text-foreground mb-2">Directory</div>
          <Link to="/ngos" className="block hover:text-foreground py-0.5">NGO finder</Link>
          <Link to="/lost-found" className="block hover:text-foreground py-0.5">Lost & Found</Link>
        </div>
        <div>
          <div className="text-foreground mb-2">Care</div>
          <Link to="/first-aid" className="block hover:text-foreground py-0.5">First aid</Link>
        </div>
      </div>
      <div className="border-t border-foreground/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground flex flex-wrap justify-between gap-2">
          <span>Colophon · Instrument Serif · JetBrains Mono</span>
          <span>Made for the animals of India</span>
        </div>
      </div>
    </footer>
  );
}
