import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LocationProvider } from "@/lib/location-context";
import { ThemeProvider } from "@/lib/theme-context";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="eyebrow">404 · Page Not Found</div>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight mt-2">Not found</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This page doesn't exist. If an animal needs help, head back and report a case.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link
            to="/"
            className="border border-border rounded-lg px-4 py-2 text-sm font-medium hover:bg-secondary transition-colors"
          >
            Go home
          </Link>
          <Link
            to="/report"
            className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-semibold hover:brightness-110 transition-all"
          >
            Report rescue
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="eyebrow">Error</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mt-2">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something broke on our end. Try refreshing or head back home.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-semibold hover:brightness-110 transition-all"
          >
            Try again
          </button>
          <a
            href="/"
            className="border border-border rounded-lg px-4 py-2 text-sm font-medium hover:bg-secondary transition-colors"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

// Set theme before first paint from saved preference or system.
const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var t=(s==='dark'||s==='light')?s:(m?'dark':'light');document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "rescuenear.me — India's animal rescue directory" },
      {
        name: "description",
        content:
          "Search verified animal-rescue NGOs across India. Filter by species, city, and distance. Location-aware, always on.",
      },
      { name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#0a0a0f", media: "(prefers-color-scheme: dark)" },
      { property: "og:title", content: "rescuenear.me — India's animal rescue directory" },
      {
        property: "og:description",
        content:
          "Search verified animal-rescue NGOs across India. Filter by species, city, and distance. Location-aware, always on.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "rescuenear.me — India's animal rescue directory" },
      {
        name: "twitter:description",
        content:
          "Search verified animal-rescue NGOs across India. Filter by species, city, and distance. Location-aware, always on.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e3ac6e33-b5af-4a07-b413-dc7633b66b38/id-preview-2aa9dd64--e6a5d63b-cfdb-47e6-a212-69fb7d93dcc7.lovable.app-1785320263657.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/e3ac6e33-b5af-4a07-b413-dc7633b66b38/id-preview-2aa9dd64--e6a5d63b-cfdb-47e6-a212-69fb7d93dcc7.lovable.app-1785320263657.png",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
      { rel: "stylesheet", href: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" },
    ],
    scripts: [{ children: THEME_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore SW registration failure in unsupported contexts
      });
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient, router]);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LocationProvider>
          <div className="min-h-screen bg-background text-foreground font-sans flex flex-col relative">
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <SiteHeader />
            <main
              id="main"
              className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col relative z-10"
            >
              <Outlet />
            </main>
            <SiteFooter />
          </div>
          <Toaster />
        </LocationProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
