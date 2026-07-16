import { Link } from "@tanstack/react-router";
import { PawPrint } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border mt-20 bg-background relative z-10">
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
          <p className="mt-3 text-muted-foreground text-xs leading-relaxed max-w-[220px]">
            The animal rescue network of India. Always on, always near.
          </p>
        </div>
        <FooterCol title="Report" links={[["Emergency form", "/report"], ["Track a case", "/track"], ["Recent cases", "/cases"]]} />
        <FooterCol title="Directory" links={[["NGO finder", "/ngos"], ["Lost & Found", "/lost-found"]]} />
        <FooterCol title="Care" links={[["First aid", "/first-aid"]]} />
      </div>
      <div className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 text-xs text-muted-foreground flex flex-wrap justify-between gap-2">
          <span>© 2026 rescuenear.me · India</span>
          <span className="font-mono">v1.0 · built for the animals</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">{title}</div>
      <ul className="space-y-1.5">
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
