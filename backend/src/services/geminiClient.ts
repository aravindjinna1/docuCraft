import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { ENV } from "../config/env";

let cachedClient: GoogleGenAI | null = null;
let cachedKey = "";

export type GeminiTier = "flagship" | "fast";

export function getGeminiClient(): GoogleGenAI {
  if (!ENV.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY not configured");
  }
  if (!cachedClient || cachedKey !== ENV.GEMINI_API_KEY) {
    cachedClient = new GoogleGenAI({
      apiKey: ENV.GEMINI_API_KEY,
      httpOptions: {
        timeout: 25_000,
        retryOptions: {
          attempts: 2,
          initialDelay: 0.5,
          maxDelay: 2.0,
        },
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedKey = ENV.GEMINI_API_KEY;
  }
  return cachedClient;
}

function toSingleLineError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/\s+/g, " ").trim().slice(0, 260);
}

function isNonRetryableAuthError(msg: string): boolean {
  return /\b(400|401|403)\b|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg);
}

function getModelsForTier(tier: GeminiTier): readonly ("gemini-4-hydrogen" | "gemini-3.5-flash-lite")[] {
  return tier === "fast"
    ? (["gemini-3.5-flash-lite", "gemini-4-hydrogen"] as const)
    : (["gemini-4-hydrogen", "gemini-3.5-flash-lite"] as const);
}

function buildConfig(
  model: "gemini-4-hydrogen" | "gemini-3.5-flash-lite",
  systemPrompt?: string,
  thinkingLevel?: ThinkingLevel
): Record<string, unknown> | undefined {
  const config: Record<string, unknown> = {};
  if (systemPrompt) {
    config.systemInstruction = systemPrompt;
  }
  if (model === "gemini-4-hydrogen" && thinkingLevel) {
    config.thinkingConfig = { thinkingLevel };
  }
  return Object.keys(config).length > 0 ? config : undefined;
}

export async function generateGeminiText(options: {
  systemPrompt?: string;
  userPrompt: string;
  thinkingLevel?: ThinkingLevel;
  tier?: GeminiTier;
}): Promise<string> {
  const ai = getGeminiClient();
  const models = getModelsForTier(options.tier ?? "flagship");
  const failures: string[] = [];

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: options.userPrompt,
        config: buildConfig(model, options.systemPrompt, options.thinkingLevel),
      });

      const text = (response.text ?? "").trim();
      if (!text) {
        throw new Error(`Gemini (${model}) returned empty content`);
      }
      return text;
    } catch (err) {
      const msg = toSingleLineError(err);
      failures.push(`${model}: ${msg}`);

      if (isNonRetryableAuthError(msg)) {
        throw new Error(
          `Gemini API authentication or permission error (${msg}). Please verify GEMINI_API_KEY in Settings > Secrets.`
        );
      }
    }
  }

  throw new Error(`Gemini request failed: ${failures.join(" | ")}`);
}

export async function streamGeminiText(options: {
  systemPrompt?: string;
  userPrompt: string;
  thinkingLevel?: ThinkingLevel;
  tier?: GeminiTier;
  signal?: AbortSignal;
  onChunk: (delta: string) => void;
}): Promise<string> {
  const ai = getGeminiClient();
  const models = getModelsForTier(options.tier ?? "flagship");
  const failures: string[] = [];

  for (const model of models) {
    if (options.signal?.aborted) {
      throw new Error("Request aborted");
    }

    let accumulated = "";
    try {
      const responseStream = await ai.models.generateContentStream({
        model,
        contents: options.userPrompt,
        config: buildConfig(model, options.systemPrompt, options.thinkingLevel),
      });

      for await (const chunk of responseStream) {
        if (options.signal?.aborted) {
          break;
        }
        const delta = chunk.text ?? "";
        if (delta) {
          accumulated += delta;
          options.onChunk(delta);
        }
      }

      if (options.signal?.aborted) {
        return accumulated.trim();
      }

      const final = accumulated.trim();
      if (!final) {
        throw new Error(`Gemini (${model}) returned empty stream`);
      }
      return final;
    } catch (err) {
      if (options.signal?.aborted) {
        return accumulated.trim();
      }

      // If we already emitted partial tokens to the client, return what we have or surface cleanly
      if (accumulated.length > 0) {
        throw err;
      }

      const msg = toSingleLineError(err);
      failures.push(`${model}: ${msg}`);

      if (isNonRetryableAuthError(msg)) {
        throw new Error(
          `Gemini API authentication or permission error (${msg}). Please verify GEMINI_API_KEY in Settings > Secrets.`
        );
      }
    }
  }

  throw new Error(`Gemini stream failed: ${failures.join(" | ")}`);
}
