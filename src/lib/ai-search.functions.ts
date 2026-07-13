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
    if (!key) throw new Error("AI not configured");
    const { createLovableAiGateway } = await import("./ai-gateway.server");
    const gateway = createLovableAiGateway(key);
    const model = gateway("google/gemini-2.5-flash");
    const city = data.city || "Mumbai, India";
    const { text } = await generateText({
      model,
      messages: [
        {
          role: "system",
          content:
            "You help people find animal-rescue NGOs and veterinary clinics. Be concise: list 3–6 verified organizations with name, area, and phone if known. Use plain markdown bullet points. If uncertain, say so and suggest calling a local municipal helpline.",
        },
        {
          role: "user",
          content: `Find animal rescue NGOs, shelters, or vets near ${city} matching: "${data.query}".`,
        },
      ],
    });
    return { answer: text };
  });
