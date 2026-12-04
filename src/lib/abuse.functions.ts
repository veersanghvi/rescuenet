import { createServerFn } from "@tanstack/react-start";
import { generateText, Output } from "ai";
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

export const analyzeAbuseReportFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => AbuseInput.parse(d))
  .handler(async ({ data }): Promise<AbuseAnalysisResult> => {
    const { getFreeVisionOrTextModel } = await import("./free-ai.server");
    const chosen = getFreeVisionOrTextModel();

    if (chosen) {
      const prompt = `You are an animal welfare investigator. Analyze the report and photo (if provided) for signs of intentional animal abuse or neglect.

Report details: ${data.description}

Rules:
- is_abuse_likely: boolean
- severity: low, medium, high, or critical
- indicators: specific signs of abuse/neglect seen or described
- ai_confidence: 0-1 score
- summary: short clinical summary`;

      try {
        const content: Array<{ type: "text"; text: string } | { type: "image"; image: URL }> = [
          { type: "text", text: prompt },
        ];
        if (data.photoDataUrl) {
          content.push({ type: "image", image: new URL(data.photoDataUrl) });
        }

        const { output } = await generateText({
          model: chosen.model,
          output: Output.object({ schema: AbuseAnalysis }),
          abortSignal: AbortSignal.timeout(8000),
          messages: [{ role: "user", content }],
        });
        return AbuseAnalysis.parse(output);
      } catch {
        // Fall through to zero-cost deterministic risk scorer
      }
    }

    return analyzeAbuseRuleBased(data.description, Boolean(data.photoDataUrl));
  });
