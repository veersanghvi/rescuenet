import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const entries = [
          { path: "/", priority: "1.0", changefreq: "daily" },
          { path: "/report", priority: "0.9", changefreq: "monthly" },
          { path: "/ngos", priority: "0.8", changefreq: "weekly" },
          { path: "/cases", priority: "0.8", changefreq: "hourly" },
          { path: "/lost-found", priority: "0.7", changefreq: "hourly" },
          { path: "/first-aid", priority: "0.7", changefreq: "monthly" },
          { path: "/track", priority: "0.6", changefreq: "monthly" },
          { path: "/rewards", priority: "0.5", changefreq: "weekly" },
          { path: "/auth", priority: "0.3", changefreq: "yearly" },
        ];
        const urls = entries
          .map(
            (e) =>
              `  <url><loc>${origin}${e.path}</loc><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
          )
          .join("\n");
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
