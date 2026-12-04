import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogIn, LogOut, Siren, MapPin, X, Loader2, PawPrint, Sun, Moon, Menu } from "lucide-react";
import { useLocation } from "@/lib/location-context";
import { useTheme } from "@/lib/theme-context";

const NAV = [
  { to: "/ngos", label: "Directory" },
  { to: "/cases", label: "Cases" },
  { to: "/track", label: "Track" },
  { to: "/lost-found", label: "Lost & Found" },
  { to: "/first-aid", label: "First Aid" },
  { to: "/rewards", label: "Rewards" },
];

export function SiteHeader() {
  const [email, setEmail] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
      setEmail(s?.user?.email ?? null),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const linkCls = (to: string) => {
    const active = pathname === to || (to !== "/" && pathname.startsWith(to));
    return `relative whitespace-nowrap text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${
      active
        ? "text-foreground bg-secondary"
        : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
    }`;
  };

  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/80 border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:flex md:justify-between">
        <Link to="/" className="flex min-w-0 items-center gap-2" aria-label="rescuenear.me home">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="w-4 h-4" strokeWidth={2.5} />
          </span>
          <span className="truncate text-[15px] font-semibold tracking-tight">
            rescuenear<span className="text-primary">.</span>me
          </span>
        </Link>

        <nav
          className="hidden md:flex items-center gap-0.5 flex-1 justify-center"
          aria-label="Primary"
        >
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

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LocationChip />
          <ThemeToggle />
          {email ? (
            <button
              onClick={() => supabase.auth.signOut()}
              className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-md border border-border hover:bg-secondary transition-colors"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-md border border-border hover:bg-secondary transition-colors"
              aria-label="Sign in"
            >
              <LogIn className="w-4 h-4" />
            </Link>
          )}
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-3 h-9 rounded-md text-sm font-semibold hover:brightness-110 transition-all shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-primary)_40%,transparent),0_8px_24px_-8px_color-mix(in_oklab,var(--color-primary)_60%,transparent)]"
          >
            <Siren className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline">Report</span>
            <span className="sr-only sm:hidden">Report emergency</span>
          </Link>
          <button
            className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-md border border-border hover:bg-secondary transition-colors"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile nav — expanded panel */}
      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="md:hidden border-t border-border bg-background/95 backdrop-blur"
        >
          <ul className="max-w-6xl mx-auto px-3 py-2 flex flex-col gap-0.5">
            {NAV.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className={`block ${linkCls(n.to)} h-11 flex items-center`}>
                  {n.label}
                </Link>
              </li>
            ))}
            {email && (
              <li>
                <Link
                  to="/dashboard"
                  className={`block ${linkCls("/dashboard")} h-11 flex items-center`}
                >
                  Dashboard
                </Link>
              </li>
            )}
            <li className="pt-1 mt-1 border-t border-border">
              {email ? (
                <button
                  onClick={() => supabase.auth.signOut()}
                  className="w-full text-left text-sm text-muted-foreground hover:text-foreground px-3 h-11 rounded-md hover:bg-secondary/60 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" /> Sign out
                </button>
              ) : (
                <Link
                  to="/auth"
                  className="w-full text-sm text-muted-foreground hover:text-foreground px-3 h-11 rounded-md hover:bg-secondary/60 flex items-center gap-2"
                >
                  <LogIn className="w-4 h-4" /> Sign in
                </Link>
              )}
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-border hover:bg-secondary transition-colors"
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

function LocationChip() {
  const { loc, status, request, clear } = useLocation();
  if (status === "loading") {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2.5 h-9 text-xs text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span className="hidden sm:inline">Locating…</span>
      </div>
    );
  }
  if (loc) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2 sm:px-2.5 h-9 text-xs">
        <span className="relative flex h-1.5 w-1.5" aria-hidden>
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
        </span>
        <MapPin className="w-3.5 h-3.5" aria-hidden />
        <span className="max-w-[90px] sm:max-w-[130px] truncate font-medium">
          {loc.label ?? `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`}
        </span>
        <button
          onClick={clear}
          className="opacity-60 hover:opacity-100"
          aria-label="Clear location"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={request}
      className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border hover:border-foreground hover:text-foreground px-2 sm:px-2.5 h-9 text-xs text-muted-foreground transition-colors"
      aria-label="Enable location for nearest-first results"
    >
      <MapPin className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">
        {status === "denied" ? "Retry location" : "Location"}
      </span>
    </button>
  );
}
