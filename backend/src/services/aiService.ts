import { ThinkingLevel } from "@google/genai";
import { ENV } from "../config/env";
import type { DocumentType, AnyDocumentInputs, RefineAction, PromptContext } from "../types";
import {
  buildGenerationPrompt,
  buildRefineGenerationPrompt,
} from "./promptService";
import {
  generateGeminiText,
  streamGeminiText,
  type GeminiTier,
} from "./geminiClient";

interface CallOptions {
  systemPrompt: string;
  userPrompt: string;
  tier: GeminiTier;
  signal?: AbortSignal;
  onChunk?: (delta: string) => void;
}

// ─── Gemini (@google/genai SDK with tiered routing + fallback) ─────
async function callGemini(opts: CallOptions): Promise<string> {
  if (opts.onChunk) {
    return streamGeminiText({
      systemPrompt: opts.systemPrompt,
      userPrompt: opts.userPrompt,
      thinkingLevel: ThinkingLevel.LOW,
      tier: opts.tier,
      signal: opts.signal,
      onChunk: opts.onChunk,
    });
  }
  return generateGeminiText({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    thinkingLevel: ThinkingLevel.LOW,
    tier: opts.tier,
  });
}

// ─── Groq (llama-3.3-70b-versatile, supports streaming fallback) ────
async function callGroq(opts: CallOptions): Promise<string> {
  if (!ENV.GROQ_API_KEY) throw new Error("GROQ_API_KEY not configured");

  const useStream = Boolean(opts.onChunk);
  const timeoutSignal = AbortSignal.timeout(45_000);
  const combinedSignal = opts.signal
    ? AbortSignal.any([opts.signal, timeoutSignal])
    : timeoutSignal;

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ENV.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: opts.systemPrompt },
        { role: "user", content: opts.userPrompt },
      ],
      temperature: 0.65,
      max_tokens: 2048,
      top_p: 0.9,
      stream: useStream,
    }),
    signal: combinedSignal,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Groq ${response.status}: ${text.slice(0, 200)}`);
  }

  if (useStream && response.body && opts.onChunk) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      if (opts.signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") break;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content ?? "";
          if (delta) {
            fullText += delta;
            opts.onChunk(delta);
          }
        } catch {
          // ignore partial SSE JSON
        }
      }
    }

    if (!fullText.trim() && !opts.signal?.aborted) {
      throw new Error("Groq returned empty stream");
    }
    return fullText.trim();
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content;
  if (!text?.trim()) throw new Error("Groq returned empty content");
  return text.trim();
}

// ─── Provider chain with fallback ─────────────────────────────────
type Provider = { name: string; fn: (opts: CallOptions) => Promise<string> };

function getProviderChain(): Provider[] {
  const chain: Provider[] = [];
  if (ENV.GEMINI_API_KEY) chain.push({ name: "Gemini", fn: callGemini });
  if (ENV.GROQ_API_KEY) chain.push({ name: "Groq", fn: callGroq });
  return chain;
}

async function callAI(opts: CallOptions): Promise<string> {
  const chain = getProviderChain();

  if (chain.length === 0) {
    throw new Error(
      "No AI providers configured. Set GEMINI_API_KEY or GROQ_API_KEY in Settings > Secrets."
    );
  }

  const errors: string[] = [];
  for (const provider of chain) {
    if (opts.signal?.aborted) break;
    try {
      console.log(`[AI] Attempting (${opts.tier}) with ${provider.name}…`);
      const result = await provider.fn(opts);
      console.log(`[AI] ${provider.name} succeeded (${result.length} chars)`);
      return result;
    } catch (err) {
      if (opts.signal?.aborted) break;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[AI] ${provider.name} failed: ${msg}`);
      errors.push(`${provider.name}: ${msg}`);
    }
  }

  if (opts.signal?.aborted) {
    return "";
  }

  throw new Error(`All AI providers failed.\n${errors.join("\n")}`);
}

// ─── Public service functions ──────────────────────────────────────
export async function generateWithAI(
  docType: DocumentType,
  inputs: AnyDocumentInputs,
  ctx: PromptContext = {}
): Promise<string> {
  const prompts = buildGenerationPrompt(docType, inputs, ctx);
  return callAI({ ...prompts, tier: "flagship" });
}

export async function refineWithAI(
  docType: DocumentType,
  action: RefineAction,
  existingContent: string
): Promise<string> {
  const prompts = buildRefineGenerationPrompt(docType, action, existingContent);
  return callAI({ ...prompts, tier: "fast" });
}

export async function streamGenerateWithAI(
  docType: DocumentType,
  inputs: AnyDocumentInputs,
  ctx: PromptContext,
  onChunk: (delta: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const prompts = buildGenerationPrompt(docType, inputs, ctx);
  return callAI({ ...prompts, tier: "flagship", onChunk, signal });
}

export async function streamRefineWithAI(
  docType: DocumentType,
  action: RefineAction,
  existingContent: string,
  onChunk: (delta: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const prompts = buildRefineGenerationPrompt(docType, action, existingContent);
  return callAI({ ...prompts, tier: "fast", onChunk, signal });
}
