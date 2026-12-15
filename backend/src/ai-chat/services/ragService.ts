/**
 * ============================================================
 *  RAG Service — Gemini + Pinecone (Parallelized & Streamable)
 *
 *  Resiliency:
 *  - Uploads parse + chunk fast and persist text locally.
 *  - Pinecone embedding runs in the background (non-blocking).
 *  - Namespace vector searches run in parallel via Promise.all.
 *  - Query falls back to local keyword search over stored text
 *    when Pinecone returns no results or is unavailable.
 * ============================================================
 */
import { ThinkingLevel } from "@google/genai";
import { ENV } from "../../config/env";
import { generateGeminiText, streamGeminiText } from "../../services/geminiClient";
import { chunkText, parseFile, truncateText } from "./fileParserService";

let _Embeddings: any = null;
let _PineconeClient: any = null;
let _PineconeStore: any = null;
let _Document: any = null;

async function ensureDeps() {
  if (!_Embeddings && ENV.GEMINI_API_KEY) {
    const genai = await import("@langchain/google-genai");
    _Embeddings = genai.GoogleGenerativeAIEmbeddings;
  }
  if (!_PineconeClient && ENV.PINECONE_API_KEY) {
    const pc = await import("@pinecone-database/pinecone");
    _PineconeClient = pc.Pinecone;
  }
  if (!_PineconeStore && ENV.PINECONE_API_KEY) {
    const ps = await import("@langchain/pinecone");
    _PineconeStore = ps.PineconeStore;
  }
  if (!_Document) {
    const cd = await import("@langchain/core/documents");
    _Document = cd.Document;
  }
}

function getEmbeddings() {
  if (!_Embeddings) throw new Error("Embeddings not loaded");
  return new _Embeddings({
    apiKey: ENV.GEMINI_API_KEY,
    model: "gemini-embedding-2",
  });
}

function getPineconeIndex() {
  if (!_PineconeClient) throw new Error("Pinecone not loaded");
  const pinecone = new _PineconeClient({ apiKey: ENV.PINECONE_API_KEY });
  return pinecone.index(ENV.PINECONE_INDEX);
}

// ─── 1. Parse + chunk (fast, no network) ──────────────────────────
export async function parseAndChunk(
  filePath: string,
  mimeType: string
): Promise<{ text: string; chunks: string[]; pageCount?: number }> {
  const parsed = await parseFile(filePath, mimeType);
  const chunks = chunkText(parsed.text, 1000, 200);
  return { text: parsed.text, chunks, pageCount: parsed.pageCount };
}

// ─── 2. Store document chunks in Pinecone (background) ────────────
export async function storeInPinecone(
  userId: string,
  fileId: string,
  filePath: string,
  mimeType: string,
  fileName: string
): Promise<{ chunkCount: number; namespace: string }> {
  const { chunks } = await parseAndChunk(filePath, mimeType);
  const namespace = `user-${userId}-file-${fileId}`;

  if (!ENV.PINECONE_API_KEY || !ENV.PINECONE_INDEX) {
    return { chunkCount: chunks.length, namespace };
  }

  console.log(`[RAG] Storing ${chunks.length} chunks in Pinecone (namespace: ${namespace})`);

  try {
    await ensureDeps();
    const embeddingModel = getEmbeddings();
    const pineconeIndex = getPineconeIndex();

    const docs = chunks.map(
      (textChunk: string, i: number) =>
        new _Document({
          pageContent: textChunk,
          metadata: {
            userId,
            fileId,
            fileName,
            chunkIndex: i,
            totalChunks: chunks.length,
          },
        })
    );

    await _PineconeStore.fromDocuments(docs, embeddingModel, {
      pineconeIndex,
      namespace,
    });
    console.log(`[RAG] Stored ${chunks.length} chunks in Pinecone (namespace: ${namespace})`);
  } catch (err: any) {
    console.warn(`[RAG] Pinecone storage failed: ${err.message}`);
  }

  return { chunkCount: chunks.length, namespace };
}

// ─── 3. Local keyword-search fallback ─────────────────────────────
export function localSearch(
  storedText: string,
  fileName: string,
  query: string,
  topK = 3
): Array<{ pageContent: string; metadata: Record<string, unknown>; score: number }> {
  if (!storedText) return [];

  const chunks = chunkText(storedText, 1000, 200);
  const stopwords = new Set([
    "a","an","the","is","are","was","were","be","been","being","to","of","in",
    "on","for","with","and","or","but","at","by","from","as","it","its","this",
    "that","these","those","what","which","who","whom","how","when","where",
    "do","does","did","have","has","had","will","would","can","could","should",
    "about","into","over","after","before","not","no","i","you","he","she","we",
    "they","my","your","their","our","me","us","them","if","then","than","so",
  ]);
  const qTokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !stopwords.has(t));

  if (qTokens.length === 0) return [];

  const scored = chunks
    .map((chunk, i) => {
      const lower = chunk.toLowerCase();
      let score = 0;
      for (const token of qTokens) {
        if (lower.includes(token)) score += 1;
      }
      score += Math.min(score, 1) * 0.5;
      return {
        pageContent: chunk,
        metadata: { fileName, chunkIndex: i },
        score,
        i,
      };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, topK);

  return scored.map(({ pageContent, metadata, score }) => ({
    pageContent,
    metadata,
    score,
  }));
}

type RetrievedChunk = {
  pageContent: string;
  metadata: Record<string, unknown>;
  score: number;
};

async function retrieveRagContext(options: {
  userId: string;
  query: string;
  fileIds?: string[];
  storedFiles?: Array<{ fileId: string; fileName: string; storedText: string }>;
}): Promise<{ retrievedContext: string; topResults: RetrievedChunk[] }> {
  const { query, storedFiles } = options;
  let topResults: RetrievedChunk[] = [];

  if (ENV.PINECONE_API_KEY && ENV.PINECONE_INDEX) {
    try {
      await ensureDeps();
      const embeddingModel = getEmbeddings();
      const pineconeIndex = getPineconeIndex();

      const namespaces = options.fileIds
        ? options.fileIds.map((fid) => `user-${options.userId}-file-${fid}`)
        : [`user-${options.userId}`];

      // Parallelized Pinecone search across all file namespaces
      const perNamespaceResults = await Promise.all(
        namespaces.map(async (ns) => {
          try {
            const vectorStore = await _PineconeStore.fromExistingIndex(embeddingModel, {
              pineconeIndex,
              namespace: ns,
            });
            const results = await vectorStore.similaritySearchWithScore(query, 3);
            return results.map(([doc, score]: [any, number]) => ({
              pageContent: doc.pageContent as string,
              metadata: doc.metadata as Record<string, unknown>,
              score,
            }));
          } catch {
            return [] as RetrievedChunk[];
          }
        })
      );

      const allResults = perNamespaceResults.flat();
      allResults.sort((a, b) => b.score - a.score);
      topResults = allResults.slice(0, 5);
    } catch (err: any) {
      console.warn(`[RAG] Pinecone search failed: ${err.message}`);
    }
  }

  // Local fallback when Pinecone returns nothing
  if (topResults.length === 0 && storedFiles && storedFiles.length > 0) {
    const localResults: RetrievedChunk[] = [];
    for (const sf of storedFiles) {
      const hits = localSearch(sf.storedText, sf.fileName, query, 3);
      if (hits.length > 0) {
        localResults.push(...hits);
      } else if (sf.storedText) {
        const introChunks = chunkText(sf.storedText, 1000, 200).slice(0, 3);
        introChunks.forEach((chunk, idx) => {
          localResults.push({
            pageContent: chunk,
            metadata: { fileName: sf.fileName, chunkIndex: idx },
            score: 0.1,
          });
        });
      }
    }
    localResults.sort((a, b) => b.score - a.score);
    topResults = localResults.slice(0, 5);
  }

  const retrievedContext = topResults
    .map(
      (r) =>
        `[From file: ${(r.metadata.fileName as string) || "Unknown"}]\n${r.pageContent}`
    )
    .join("\n\n---\n\n");

  return { retrievedContext, topResults };
}

function buildRagSystemPrompt(retrievedContext: string): string {
  return `You are a helpful document analysis assistant. Your job is to answer questions based ONLY on the context provided below. Be clear and specific.

Context from user's documents:
${retrievedContext}

Instructions:
- Answer based solely on the provided context
- If the context doesn't contain enough info, say so honestly
- Reference which file the info came from when possible
- Keep answers concise but thorough`;
}

function buildSources(topResults: RetrievedChunk[]) {
  return topResults.map((r) => ({
    fileName: (r.metadata.fileName as string) || "Unknown",
    chunkIndex: (r.metadata.chunkIndex as number) || 0,
    score: r.score,
    excerpt: truncateText(r.pageContent, 120),
  }));
}

function getNoContextReply(fileCount: number): string {
  if (fileCount > 0) {
    return "I found your uploaded files but couldn't retrieve specific relevant content. Try asking a more specific question about your documents.";
  }
  return "Welcome! I'm your AI Document Assistant.\n\nTo get started, upload a PDF, DOCX, or TXT file using the panel on the right. Once uploaded, I can answer questions about the content right here.";
}

// ─── 4. Answer a user's question using RAG ─────────────────────────
export async function queryWithRAG(options: {
  userId: string;
  sessionId: string;
  query: string;
  fileIds?: string[];
  storedFiles?: Array<{ fileId: string; fileName: string; storedText: string }>;
}): Promise<{
  answer: string;
  sources: Array<{ fileName: string; chunkIndex: number; score: number; excerpt: string }>;
}> {
  const { query, storedFiles } = options;

  if (!ENV.GEMINI_API_KEY) {
    return {
      answer:
        "RAG pipeline is not configured. Please set GEMINI_API_KEY in Settings > Secrets to enable document Q&A.",
      sources: [],
    };
  }

  const { retrievedContext, topResults } = await retrieveRagContext(options);

  let answer: string;
  if (retrievedContext) {
    try {
      answer = await generateGeminiText({
        systemPrompt: buildRagSystemPrompt(retrievedContext),
        userPrompt: query,
        thinkingLevel: ThinkingLevel.LOW,
        tier: "fast",
      });
    } catch (err: any) {
      console.log(`[RAG] Gemini unavailable, using source excerpts: ${err?.message || err}`);
      answer = `Based on your documents, here's what I found:\n\n${topResults
        .map(
          (r, i) =>
            `Source ${i + 1} (from ${r.metadata.fileName || "Unknown"}):\n${truncateText(r.pageContent, 300)}`
        )
        .join("\n\n")}`;
    }
  } else {
    const fileCount = options.fileIds?.length || storedFiles?.length || 0;
    answer = getNoContextReply(fileCount);
  }

  return { answer, sources: buildSources(topResults) };
}

// ─── 5. Streaming RAG Query ────────────────────────────────────────
export async function streamQueryWithRAG(options: {
  userId: string;
  sessionId: string;
  query: string;
  fileIds?: string[];
  storedFiles?: Array<{ fileId: string; fileName: string; storedText: string }>;
  signal?: AbortSignal;
  onChunk: (delta: string) => void;
}): Promise<{
  answer: string;
  sources: Array<{ fileName: string; chunkIndex: number; score: number; excerpt: string }>;
}> {
  const { query, storedFiles, signal, onChunk } = options;

  if (!ENV.GEMINI_API_KEY) {
    const answer =
      "RAG pipeline is not configured. Please set GEMINI_API_KEY in Settings > Secrets to enable document Q&A.";
    onChunk(answer);
    return { answer, sources: [] };
  }

  const { retrievedContext, topResults } = await retrieveRagContext(options);
  if (signal?.aborted) {
    return { answer: "", sources: buildSources(topResults) };
  }

  let answer = "";
  if (retrievedContext) {
    try {
      answer = await streamGeminiText({
        systemPrompt: buildRagSystemPrompt(retrievedContext),
        userPrompt: query,
        thinkingLevel: ThinkingLevel.LOW,
        tier: "fast",
        signal,
        onChunk,
      });
    } catch (err: any) {
      if (signal?.aborted) {
        return { answer, sources: buildSources(topResults) };
      }
      console.log(`[RAG:Stream] Gemini unavailable, using excerpts: ${err?.message || err}`);
      answer = `Based on your documents, here's what I found:\n\n${topResults
        .map(
          (r, i) =>
            `Source ${i + 1} (from ${r.metadata.fileName || "Unknown"}):\n${truncateText(r.pageContent, 300)}`
        )
        .join("\n\n")}`;
      onChunk(answer);
    }
  } else {
    const fileCount = options.fileIds?.length || storedFiles?.length || 0;
    answer = getNoContextReply(fileCount);
    onChunk(answer);
  }

  return { answer, sources: buildSources(topResults) };
}

// ─── 6. Delete vectors when user removes a file ────────────────────
export async function deleteFileVectors(userId: string, fileId: string): Promise<void> {
  if (!ENV.PINECONE_API_KEY || !ENV.PINECONE_INDEX) {
    return;
  }

  const namespace = `user-${userId}-file-${fileId}`;
  try {
    await ensureDeps();
    const pineconeIndex = getPineconeIndex();
    await pineconeIndex.namespace(namespace).deleteAll();
    console.log(`[RAG] Deleted vectors in namespace: ${namespace}`);
  } catch (err) {
    console.warn(`[RAG] Could not delete namespace ${namespace}:`, err);
  }
}

export async function ingestFile(
  userId: string,
  fileId: string,
  filePath: string,
  mimeType: string
): Promise<{ chunkCount: number; namespace: string }> {
  const { chunks } = await parseAndChunk(filePath, mimeType);
  const namespace = `user-${userId}-file-${fileId}`;
  storeInPinecone(userId, fileId, filePath, mimeType, filePath.split(/[\\/]/).pop() || "file")
    .catch(() => {});
  return { chunkCount: chunks.length, namespace };
}
