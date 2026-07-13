import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Siren, Menu, X } from "lucide-react";

const NAV = [
  { to: "/cases", label: "Cases" },
  { to: "/ngos", label: "NGOs" },
  { to: "/lost-found", label: "Lost & Found" },
  { to: "/first-aid", label: "First Aid" },
];

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-display text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Siren className="h-5 w-5" />
          </span>
          <span>RESCUENET</span>
        </Link>
        <nav className="hidden md:flex items-center gap-6">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-sm font-medium text-foreground/80 hover:text-foreground [&.active]:text-primary">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden md:flex items-center gap-2">
          <Link to="/track">
            <Button variant="ghost" size="sm">Track case</Button>
          </Link>
          {email ? (
            <Link to="/dashboard">
              <Button variant="outline" size="sm">Dashboard</Button>
            </Link>
          ) : (
            <Link to="/auth">
              <Button variant="outline" size="sm">Sign in</Button>
            </Link>
          )}
          <Link to="/report">
            <Button size="sm" className="bg-primary text-primary-foreground hover:opacity-90 shadow-urgent">
              Report rescue
            </Button>
          </Link>
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-border bg-background">
          <div className="mx-auto max-w-6xl px-4 py-3 flex flex-col gap-3">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="text-sm font-medium">
                {n.label}
              </Link>
            ))}
            <Link to="/track" onClick={() => setOpen(false)} className="text-sm">Track case</Link>
            {email ? (
              <Link to="/dashboard" onClick={() => setOpen(false)} className="text-sm">Dashboard</Link>
            ) : (
              <Link to="/auth" onClick={() => setOpen(false)} className="text-sm">Sign in</Link>
            )}
            <Link to="/report" onClick={() => setOpen(false)}>
              <Button className="w-full bg-primary text-primary-foreground">Report rescue</Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
