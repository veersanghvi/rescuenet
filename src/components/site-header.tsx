import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, LogIn, LogOut, HeartHandshake, LifeBuoy, MapPin, Siren } from "lucide-react";

const NAV = [
  { to: "/track", label: "Track", icon: Search },
  { to: "/first-aid", label: "Until Help", icon: LifeBuoy },
  { to: "/lost-found", label: "Lost & Found", icon: HeartHandshake },
  { to: "/ngos", label: "NGOs", icon: MapPin },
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
    const active = pathname === to;
    return `text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
      active
        ? "text-[#E63946] bg-[#FEECEE] dark:bg-[#E63946]/10"
        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
    }`;
  };
  const iconCls = (to: string) => {
    const active = pathname === to;
    return `p-2 rounded-lg transition-colors ${
      active
        ? "text-[#E63946] bg-[#FEECEE] dark:bg-[#E63946]/10"
        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
    }`;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <header className="bg-white dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-[#E63946] text-white">
            <Siren className="h-4 w-4" />
          </span>
          <div className="leading-none">
            <div className="text-sm font-bold tracking-tight text-[#1F2937] dark:text-slate-100">rescue</div>
            <div className="text-sm font-bold tracking-tight text-[#2A9D8F]">near.me</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1">
          <div className="hidden sm:flex items-center gap-1 mr-2">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className={linkCls(n.to)}>{n.label}</Link>
            ))}
            {email && (
              <Link to="/dashboard" className={linkCls("/dashboard")}>Dashboard</Link>
            )}
          </div>
          <div className="flex sm:hidden items-center gap-1">
            {NAV.map((n) => {
              const Icon = n.icon;
              return (
                <Link key={n.to} to={n.to} className={iconCls(n.to)} aria-label={n.label}>
                  <Icon className="w-4 h-4" />
                </Link>
              );
            })}
          </div>
          {email ? (
            <button
              onClick={signOut}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Log out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <Link to="/auth" className={iconCls("/auth")} aria-label="Sign in">
              <LogIn className="w-4 h-4" />
            </Link>
          )}
          <Link
            to="/report"
            className="ml-1 inline-flex items-center gap-1.5 bg-[#E63946] hover:bg-[#D62F3D] text-white text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
          >
            <Siren className="w-3.5 h-3.5" />
            Report
          </Link>
        </nav>
      </div>
    </header>
  );
}
