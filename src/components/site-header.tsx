import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogIn, LogOut, Siren, MapPin, X, Loader2, PawPrint } from "lucide-react";
import { useLocation } from "@/lib/location-context";

const NAV = [
  { to: "/ngos", label: "Directory" },
  { to: "/report", label: "Report" },
  { to: "/track", label: "Track" },
  { to: "/lost-found", label: "Lost & Found" },
  { to: "/first-aid", label: "First Aid" },
];

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const linkCls = (to: string) => {
    const active = pathname === to || (to !== "/" && pathname.startsWith(to));
    return `relative whitespace-nowrap text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${
      active
        ? "text-foreground bg-secondary"
        : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
    }`;
  };

  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/70 border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="w-4 h-4" strokeWidth={2.5} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">
            rescuenear<span className="text-primary">.</span>me
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={linkCls(n.to)}>
              {n.label}
            </Link>
          ))}
          {email && (
            <Link to="/dashboard" className={linkCls("/dashboard")}>
              Dashboard
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <LocationChip />
          {email ? (
            <button
              onClick={() => supabase.auth.signOut()}
              className="hidden sm:inline-flex items-center justify-center h-8 w-8 rounded-md border border-border hover:bg-secondary transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center justify-center h-8 w-8 rounded-md border border-border hover:bg-secondary transition-colors"
              aria-label="Sign in"
            >
              <LogIn className="w-3.5 h-3.5" />
            </Link>
          )}
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-3 h-8 rounded-md text-sm font-medium hover:brightness-110 transition-all shadow-[0_0_0_1px_rgba(255,59,48,0.4),0_8px_24px_-8px_rgba(255,59,48,0.6)]"
          >
            <Siren className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Report</span>
          </Link>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden border-t border-border">
        <div className="max-w-6xl mx-auto px-2 h-11 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className={linkCls(n.to)}>
              {n.label}
            </Link>
          ))}
          {email && (
            <Link to="/dashboard" className={linkCls("/dashboard")}>
              Dashboard
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function LocationChip() {
  const { loc, status, request, clear } = useLocation();
  if (status === "loading") {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2.5 h-8 text-xs text-muted-foreground">
        <Loader2 className="w-3 h-3 animate-spin" /> Locating…
      </div>
    );
  }
  if (loc) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2.5 h-8 text-xs">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
        </span>
        <MapPin className="w-3 h-3" />
        <span className="max-w-[110px] truncate font-medium">{loc.label ?? `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`}</span>
        <button onClick={clear} className="opacity-50 hover:opacity-100" aria-label="Clear location">
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={request}
      className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border hover:border-foreground px-2.5 h-8 text-xs text-muted-foreground hover:text-foreground transition-colors"
    >
      <MapPin className="w-3 h-3" /> {status === "denied" ? "Retry" : "Location"}
    </button>
  );
}
