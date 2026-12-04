import { Link } from "@tanstack/react-router";
import { PawPrint } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border mt-16 bg-background relative z-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-primary text-primary-foreground">
              <PawPrint className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
            <span className="font-semibold tracking-tight">
              rescuenear<span className="text-primary">.</span>me
            </span>
          </div>
          <p className="mt-3 text-muted-foreground text-xs leading-relaxed max-w-[240px]">
            India's animal rescue network. Always on, always near.
          </p>
        </div>
        <FooterCol
          title="Rescue"
          links={[
            ["Report emergency", "/report"],
            ["Track a case", "/track"],
            ["Active cases", "/cases"],
          ]}
        />
        <FooterCol
          title="Network"
          links={[
            ["NGO directory", "/ngos"],
            ["Lost & Found", "/lost-found"],
            ["Volunteer sign in", "/auth"],
          ]}
        />
        <FooterCol
          title="Care & Rewards"
          links={[
            ["First aid guide", "/first-aid"],
            ["RescueCoin rewards", "/rewards"],
          ]}
        />
      </div>
      <div className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 text-xs text-muted-foreground flex flex-wrap justify-between gap-2">
          <span>© 2026 rescuenear.me · India</span>
          <span className="font-mono">built for the animals</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
        {title}
      </div>
      <ul className="space-y-2">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link to={href} className="text-foreground/80 hover:text-primary transition-colors">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
