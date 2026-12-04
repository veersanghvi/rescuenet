import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";

const Input = z.object({
  query: z.string().trim().min(2).max(200),
  city: z.string().trim().max(80).optional(),
});

type OsmPlace = {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  extratags?: {
    phone?: string;
    "contact:phone"?: string;
    opening_hours?: string;
    website?: string;
  };
};

async function searchOsmAmenities(city: string): Promise<OsmPlace[]> {
  const queries = [`[veterinary] ${city}`, `[animal_shelter] ${city}`];
  const results = await Promise.all(
    queries.map(async (q) => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&extratags=1&limit=5`;
        const res = await fetch(url, {
          headers: {
            "User-Agent": "rescuenear.me/1.0 (https://rescuenear.me)",
            "Accept-Language": "en",
          },
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) return [] as OsmPlace[];
        const json = await res.json();
        return Array.isArray(json) ? (json as OsmPlace[]) : [];
      } catch {
        return [] as OsmPlace[];
      }
    }),
  );

  const seen = new Set<number>();
  const merged: OsmPlace[] = [];
  for (const list of results) {
    for (const item of list) {
      if (!seen.has(item.place_id)) {
        seen.add(item.place_id);
        merged.push(item);
      }
    }
  }
  return merged.slice(0, 6);
}

export const aiSearchNgos = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const city = data.city?.trim() || "India";
    const lines: string[] = [];

    // 1. Live OpenStreetMap lookup (100% free, zero API key required)
    const osmPlaces = await searchOsmAmenities(city);
    if (osmPlaces.length > 0) {
      lines.push(`Nearby Veterinary & Shelter Listings (OpenStreetMap — ${city}):`);
      for (const p of osmPlaces) {
        const title = p.name || p.display_name.split(",")[0];
        const shortAddr = p.display_name.split(",").slice(1, 4).join(",").trim();
        const phone = p.extratags?.phone || p.extratags?.["contact:phone"];
        const hours = p.extratags?.opening_hours;
        const details = [
          shortAddr,
          phone ? `Phone: ${phone}` : null,
          hours ? `Hours: ${hours}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        lines.push(`• ${title}${details ? ` — ${details}` : ""}`);
      }
    }

    // 2. Optional free-tier LLM enrichment if configured (Gemini / OpenRouter / Pollinations)
    try {
      const { getFreeVisionOrTextModel } = await import("./free-ai.server");
      const chosen = getFreeVisionOrTextModel();
      if (chosen) {
        const { text } = await generateText({
          model: chosen.model,
          abortSignal: AbortSignal.timeout(7000),
          messages: [
            {
              role: "system",
              content:
                "You help people find animal-rescue NGOs and veterinary clinics in India. List 3–5 local organizations with area and phone if known. Use concise bullet points.",
            },
            {
              role: "user",
              content: `Find animal rescue NGOs, shelters, or vets near ${city} matching: "${data.query}".`,
            },
          ],
        });
        if (text.trim()) {
          if (lines.length > 0) lines.push("");
          lines.push(text.trim());
        }
      }
    } catch {
      // Ignore optional LLM failure; OSM + national helplines still succeed
    }

    // 3. Always provide verified national Indian emergency helplines
    if (lines.length > 0) lines.push("");
    lines.push("National Emergency Helplines (India):");
    lines.push("• 1962 — Government Mobile Veterinary Ambulance (stray & livestock emergencies)");
    lines.push("• 112 — National Emergency Dispatch (police/traffic hazard assistance)");
    lines.push("• +91 11 2081 8191 — People For Animals (PFA) National Desk");

    return {
      answer: lines.join("\n"),
      error: null as string | null,
    };
  });
