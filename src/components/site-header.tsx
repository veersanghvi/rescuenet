import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LogIn, LogOut, Siren, MapPin, Sun, Moon, X, Loader2 } from "lucide-react";
import { useLocation } from "@/lib/location-context";
import { useTheme } from "@/lib/theme-context";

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
  const [today, setToday] = useState<string>("");

  useEffect(() => {
    setToday(new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }));
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const linkCls = (to: string) => {
    const active = pathname === to || (to !== "/" && pathname.startsWith(to));
    return `whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.22em] transition-colors px-1 py-0.5 border-b-2 ${
      active
        ? "text-[color:var(--color-primary)] border-[color:var(--color-primary)]"
        : "text-foreground/70 border-transparent hover:text-foreground hover:border-foreground"
    }`;
  };

  return (
    <header className="relative z-20 border-b-2 border-foreground bg-background">
      {/* Micro dateline strip */}
      <div className="border-b border-foreground/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-7 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          <span className="hidden sm:inline">India · Est. 2026 · Vol. I</span>
          <span className="hidden md:inline">A directory of animal rescuers, always on</span>
          <span>{today}</span>
        </div>
      </div>

      {/* Masthead */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-3 min-w-0">
          <span className="grid h-11 w-11 shrink-0 place-items-center bg-foreground text-background font-serif text-3xl leading-none italic">R</span>
          <div className="leading-tight min-w-0">
            <div className="font-serif text-2xl sm:text-[28px] leading-none">
              rescuenear<span className="text-[color:var(--color-primary)]">.</span>me
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground mt-1 hidden sm:block">
              The animal rescue almanac
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <LocationChip />
          <ThemeToggle />
          {email ? (
            <button
              onClick={() => supabase.auth.signOut()}
              className="border border-foreground/40 hover:border-foreground p-2 transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Link
              to="/auth"
              className="border border-foreground/40 hover:border-foreground p-2 transition-colors"
              aria-label="Sign in"
            >
              <LogIn className="w-3.5 h-3.5" />
            </Link>
          )}
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 bg-[color:var(--color-primary)] text-white px-3 py-2 font-mono text-[11px] uppercase tracking-[0.2em] hover:opacity-90"
          >
            <Siren className="w-3.5 h-3.5" /> Report
          </Link>
        </div>
      </div>

      {/* Nav row */}
      <div className="border-t border-foreground/25 bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar">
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

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      title={theme === "dark" ? "Switch to light" : "Switch to dark"}
      className="border border-foreground/40 hover:border-foreground p-2 transition-colors"
    >
      {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
    </button>
  );
}

function LocationChip() {
  const { loc, status, request, clear } = useLocation();
  if (status === "loading") {
    return (
      <div className="inline-flex items-center gap-1.5 border border-foreground/40 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em]">
        <Loader2 className="w-3 h-3 animate-spin" /> Locating…
      </div>
    );
  }
  if (loc) {
    return (
      <div className="inline-flex items-center gap-1.5 border border-[color:var(--color-primary)] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em]">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color:var(--color-primary)] opacity-70" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[color:var(--color-primary)]" />
        </span>
        <MapPin className="w-3 h-3" />
        <span className="max-w-[120px] truncate">{loc.label ?? `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`}</span>
        <button onClick={clear} className="ml-1 opacity-60 hover:opacity-100" aria-label="Clear location">
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={request}
      className="inline-flex items-center gap-1.5 border border-dashed border-foreground/60 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] hover:border-foreground hover:bg-foreground hover:text-background transition-colors"
    >
      <MapPin className="w-3 h-3" /> {status === "denied" ? "Denied — retry" : "Set location"}
    </button>
  );
}
