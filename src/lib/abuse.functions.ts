import { createServerFn } from "@tanstack/react-start";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";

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

export type AbuseAnalysisResult = z.infer<typeof AbuseAnalysis>;

export const analyzeAbuseReportFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => AbuseInput.parse(d))
  .handler(async ({ data }): Promise<AbuseAnalysisResult> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("AI not configured");
    const { createLovableAiGateway } = await import("./ai-gateway.server");
    const gateway = createLovableAiGateway(key);
    const model = gateway("google/gemini-2.5-flash");

    const prompt = `You are a specialized animal welfare investigator. Analyze the following report and photo (if provided) for signs of intentional animal abuse or neglect.
    
    Report details: ${data.description}
    
    Rules:
    - is_abuse_likely: boolean, true if the evidence suggests intentional harm or severe neglect.
    - severity: low, medium, high, or critical.
    - indicators: list specific signs of abuse seen or described (e.g., tethering injuries, malnutrition, physical trauma).
    - ai_confidence: 0-1 score of your certainty.
    - summary: a short, clinical summary of the findings.`;

    try {
      const content: any[] = [{ type: "text", text: prompt }];
      if (data.photoDataUrl) {
        content.push({ type: "image", image: new URL(data.photoDataUrl) });
      }

      const { output } = await generateText({
        model,
        output: Output.object({ schema: AbuseAnalysis }),
        messages: [{ role: "user", content }],
      });
      return AbuseAnalysis.parse(output);
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) {
        return {
          is_abuse_likely: false,
          severity: "low",
          indicators: ["Analysis failed"],
          ai_confidence: 0,
          summary: "AI analysis could not be completed for this report.",
        };
      }
      throw e;
    }
  });

export const getCoinsBalanceFn = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // In a real app, we'd get the user from the session middleware.
    // This is a placeholder for the logic.
    return { balance: 0 };
  });
