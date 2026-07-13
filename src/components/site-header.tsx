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
    <header className="sticky top-0 z-50 border-b-2 border-border bg-background/98 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-3 font-display text-xl">
          <span className="grid h-11 w-11 place-items-center rounded-md bg-primary text-primary-foreground">
            <Siren className="h-6 w-6" />
          </span>
          <span>RESCUENET</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-base font-semibold text-foreground hover:text-primary [&.active]:text-primary">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden md:flex items-center gap-2">
          <Link to="/track">
            <Button variant="ghost" className="text-base font-semibold h-11 px-4">Track case</Button>
          </Link>
          {email ? (
            <Link to="/dashboard">
              <Button variant="outline" className="text-base font-semibold h-11 px-4">Dashboard</Button>
            </Link>
          ) : (
            <Link to="/auth">
              <Button variant="outline" className="text-base font-semibold h-11 px-4">Sign in</Button>
            </Link>
          )}
          <Link to="/report">
            <Button className="bg-primary text-primary-foreground hover:opacity-90 shadow-urgent text-base font-bold h-11 px-5">
              <Siren className="mr-2 h-5 w-5" /> Report rescue
            </Button>
          </Link>
        </div>
        <button className="md:hidden p-2" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t-2 border-border bg-background">
          <div className="mx-auto max-w-6xl px-4 py-4 flex flex-col gap-4">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="text-lg font-semibold py-2">
                {n.label}
              </Link>
            ))}
            <Link to="/track" onClick={() => setOpen(false)} className="text-lg font-semibold py-2">Track case</Link>
            {email ? (
              <Link to="/dashboard" onClick={() => setOpen(false)} className="text-lg font-semibold py-2">Dashboard</Link>
            ) : (
              <Link to="/auth" onClick={() => setOpen(false)} className="text-lg font-semibold py-2">Sign in</Link>
            )}
            <Link to="/report" onClick={() => setOpen(false)}>
              <Button className="w-full bg-primary text-primary-foreground text-lg font-bold h-14">
                <Siren className="mr-2 h-5 w-5" /> Report rescue
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
