import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export type FreeProviderEngine = "gemini" | "openrouter" | "lovable" | "pollinations";

export function getFreeVisionOrTextModel(): {
  model: ReturnType<ReturnType<typeof createOpenAICompatible>>;
  engine: FreeProviderEngine;
} | null {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (geminiKey) {
    const provider = createOpenAICompatible({
      name: "google-ai-studio",
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      apiKey: geminiKey,
    });
    return { model: provider("gemini-3.5-flash-lite"), engine: "gemini" };
  }

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (openrouterKey) {
    const provider = createOpenAICompatible({
      name: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: openrouterKey,
      headers: {
        "HTTP-Referer": "https://rescuenear.me",
        "X-Title": "rescuenear.me",
      },
    });
    return { model: provider("openrouter/free"), engine: "openrouter" };
  }

  const lovableKey = process.env.LOVABLE_API_KEY;
  if (lovableKey) {
    const provider = createOpenAICompatible({
      name: "lovable",
      baseURL: "https://ai.gateway.lovable.dev/v1",
      headers: {
        "Lovable-API-Key": lovableKey,
        "X-Lovable-AIG-SDK": "vercel-ai-sdk",
      },
    });
    return { model: provider("google/gemini-2.5-flash"), engine: "lovable" };
  }

  return null;
}

export function getAnonymousPollinationsModel() {
  const provider = createOpenAICompatible({
    name: "pollinations",
    baseURL: "https://text.pollinations.ai/openai",
    apiKey: "free",
  });
  return { model: provider("openai"), engine: "pollinations" as const };
}
