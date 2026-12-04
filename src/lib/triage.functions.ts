import { createServerFn } from "@tanstack/react-start";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";

const Input = z.object({
  photoDataUrl: z.string().min(20).max(10_000_000),
  notes: z.string().max(500).optional(),
});

const Result = z.object({
  species: z.string(),
  severity: z.enum(["low", "medium", "high", "critical"]),
  condition_summary: z.string(),
  suggested_actions: z.array(z.string()),
  recommended_ngo_types: z.array(z.string()),
});

export type TriageResult = z.infer<typeof Result> & { unavailable?: boolean };

export const triageFromPhoto = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<TriageResult> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) {
      return {
        species: "Other",
        severity: "medium",
        condition_summary: "",
        suggested_actions: [
          "Keep a calm perimeter and avoid crowding the animal",
          "Note exact landmarks for responders",
          "Call the nearest rescue NGO from the Directory",
        ],
        recommended_ngo_types: ["general_vet"],
        unavailable: true,
      };
    }
    const { createLovableAiGateway } = await import("./ai-gateway.server");
    const gateway = createLovableAiGateway(key);
    const model = gateway("google/gemini-2.5-flash");

    const prompt = `You are a veterinary triage assistant reviewing a photo of a possibly injured or stranded animal reported to an emergency rescue platform. Look at the image and any reporter notes and return a JSON assessment.

Rules:
- species: one of Dog, Cat, Cow, Bird, Reptile, Other (best guess even if unclear)
- severity: low, medium, high, or critical
  * critical = life-threatening, bleeding heavily, unresponsive, hit by vehicle, severe trauma
  * high = visible injury or distress, needs help today
  * medium = unwell / stranded but stable
  * low = healthy-looking, lost, or minor issue
- condition_summary: one short factual sentence (<= 140 chars)
- suggested_actions: 2-4 short bullets the reporter can do NOW while help arrives
- recommended_ngo_types: 1-3 tags from: general_vet, wildlife, birds, large_animal, street_dog, cat_rescue, reptile

Reporter notes: ${data.notes || "(none provided)"}`;

    try {
      const { output } = await generateText({
        model,
        output: Output.object({ schema: Result }),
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
      return Result.parse(output);
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) {
        // Best-effort fallback
        return {
          species: "Other",
          severity: "medium",
          condition_summary: "Could not auto-analyze photo. Please describe the animal.",
          suggested_actions: [
            "Keep a safe distance",
            "Do not feed or move the animal unless in immediate danger",
            "Call the nearest rescue NGO",
          ],
          recommended_ngo_types: ["general_vet"],
        };
      }
      throw e;
    }
  });
