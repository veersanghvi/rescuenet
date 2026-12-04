import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { ruleBasedTriage, type RuleTriageOutput } from "./rule-triage";

const Input = z.object({
  photoDataUrl: z.string().min(20).max(10_000_000).optional(),
  notes: z.string().max(500).optional(),
  speciesHint: z.string().max(40).optional(),
});

const Result = z.object({
  species: z.string(),
  severity: z.enum(["low", "medium", "high", "critical"]),
  condition_summary: z.string(),
  suggested_actions: z.array(z.string()),
  recommended_ngo_types: z.array(z.string()),
});

export type TriageResult = RuleTriageOutput & { unavailable?: boolean };

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object in model output");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

export const triageFromPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<TriageResult> => {
    const { getFreeVisionOrTextModel } = await import("./free-ai.server");
    const chosen = getFreeVisionOrTextModel();

    if (chosen && data.photoDataUrl) {
      const prompt = `You are a veterinary triage assistant reviewing a photo of an animal reported to an emergency rescue platform.
Reply ONLY with a single raw JSON object (no markdown, no explanation) matching this exact schema:
{
  "species": "Dog" | "Cat" | "Cow" | "Bird" | "Reptile" | "Wildlife" | "Livestock" | "Other",
  "severity": "low" | "medium" | "high" | "critical",
  "condition_summary": "one short factual sentence (<= 140 chars)",
  "suggested_actions": ["2-4 short bullets the reporter can do NOW while help arrives"],
  "recommended_ngo_types": ["1-3 tags from: general_vet, wildlife, birds, large_animal, street_dog, cat_rescue, reptile"]
}

Reporter notes: ${data.notes || "(none provided)"}`;

      try {
        const { text } = await generateText({
          model: chosen.model,
          abortSignal: AbortSignal.timeout(15_000),
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image", image: new URL(data.photoDataUrl) },
              ],
            },
          ],
        });
        const parsed = Result.parse(extractJsonObject(text));
        return { ...parsed, engine: chosen.engine };
      } catch {
        // Fall through to zero-cost deterministic triage
      }
    }

    return ruleBasedTriage(data.notes ?? "", data.speciesHint);
  });
