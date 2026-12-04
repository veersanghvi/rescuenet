import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";

const Input = z.object({
  query: z.string().trim().min(3).max(200),
  city: z.string().trim().max(80).optional(),
});

export const aiSearchNgos = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) {
      return {
        answer: null as string | null,
        error:
          "AI search is not configured in this environment. Try clearing filters or expanding your search radius.",
      };
    }
    const { createLovableAiGateway } = await import("./ai-gateway.server");
    const gateway = createLovableAiGateway(key);
    const model = gateway("google/gemini-2.5-flash");
    const city = data.city || "India";
    const { text } = await generateText({
      model,
      messages: [
        {
          role: "system",
          content:
            "You help people find animal-rescue NGOs and veterinary clinics in India. Be concise: list 3–6 verified organizations with name, area, and phone if known. Use plain bullet points. If uncertain, say so and suggest calling a local municipal helpline.",
        },
        {
          role: "user",
          content: `Find animal rescue NGOs, shelters, or vets near ${city} matching: "${data.query}".`,
        },
      ],
    });
    return { answer: text, error: null as string | null };
  });
