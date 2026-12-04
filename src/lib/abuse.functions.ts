import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { analyzeAbuseRuleBased, type RuleAbuseOutput } from "./rule-triage";

const AbuseInput = z.object({
  photoDataUrl: z.string().min(20).max(10_000_000).optional(),
  description: z.string().min(10).max(1000),
});

const AbuseAnalysis = z.object({
  is_abuse_likely: z.boolean(),
  severity: z.enum(["low", "medium", "high", "critical"]),
  indicators: z.array(z.string()),
  ai_confidence: z.number(),
  summary: z.string(),
});

export type AbuseAnalysisResult = RuleAbuseOutput;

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

export const analyzeAbuseReportFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => AbuseInput.parse(d))
  .handler(async ({ data }): Promise<AbuseAnalysisResult> => {
    const { getFreeVisionOrTextModel } = await import("./free-ai.server");
    const chosen = getFreeVisionOrTextModel();

    if (chosen) {
      const prompt = `You are an animal welfare investigator. Analyze the report and photo (if provided) for signs of intentional animal abuse or neglect.
Reply ONLY with a single raw JSON object (no markdown, no explanation):
{
  "is_abuse_likely": boolean,
  "severity": "low" | "medium" | "high" | "critical",
  "indicators": ["specific signs of abuse or neglect"],
  "ai_confidence": number between 0 and 1,
  "summary": "short clinical summary"
}

Report details: ${data.description}`;

      try {
        const content: Array<{ type: "text"; text: string } | { type: "image"; image: URL }> = [
          { type: "text", text: prompt },
        ];
        if (data.photoDataUrl) {
          content.push({ type: "image", image: new URL(data.photoDataUrl) });
        }

        const { text } = await generateText({
          model: chosen.model,
          abortSignal: AbortSignal.timeout(15_000),
          messages: [{ role: "user", content }],
        });
        return AbuseAnalysis.parse(extractJsonObject(text));
      } catch {
        // Fall through to zero-cost deterministic risk scorer
      }
    }

    return analyzeAbuseRuleBased(data.description, Boolean(data.photoDataUrl));
  });
