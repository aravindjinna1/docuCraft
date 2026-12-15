import { Router, Response } from "express";
import { requireAuth, AuthedRequest } from "../middleware/requireAuth";

import { v4 as uuidv4 } from "uuid";
import type { GenerateRequest } from "../types";
import {
  generateWithAI,
  refineWithAI,
  streamGenerateWithAI,
  streamRefineWithAI,
} from "../services/aiService";
import { GeneratedDocument } from "../models/GeneratedDocument";
import {
  getPromptContext,
  recordGeneration,
} from "../services/preferencesService";
import { deriveDocumentTitle } from "../services/promptService";

const router = Router();

const VALID_TYPES = [
  "email",
  "cover_letter",
  "leave_letter",
  "resignation_letter",
  "resume",
  "custom",
  "memo",
  "proposal",
  "agreement",
  "meeting_minutes",
  "report",
];

router.post("/", requireAuth, async (req: AuthedRequest, res: Response) => {
  const { documentType, inputs, refineAction, existingContent } =
    req.body as GenerateRequest;

  const userId = req.user!.userId;

  if (!documentType || !inputs) {
    res.status(400).json({
      success: false,
      error: "documentType and inputs are required",
    });
    return;
  }

  if (!VALID_TYPES.includes(documentType)) {
    res.status(400).json({
      success: false,
      error: `Invalid documentType. Must be one of: ${VALID_TYPES.join(", ")}`,
    });
    return;
  }

  try {
    let content: string;

    if (refineAction && existingContent) {
      console.log(`[Generate] Refine action: ${refineAction} on ${documentType}`);
      content = await refineWithAI(documentType, refineAction, existingContent);
    } else {
      console.log(`[Generate] Fresh generation: ${documentType} for user ${userId}`);
      const ctx = await getPromptContext(userId);
      content = await generateWithAI(documentType, inputs, ctx);
    }

    const title = deriveDocumentTitle(documentType, inputs);
    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const documentId = uuidv4();

    const savedDoc = await GeneratedDocument.create({
      documentId,
      userId,
      documentType,
      title,
      inputs,
      content,
      wordCount,
    });

    if (!refineAction) {
      recordGeneration(userId, documentType, inputs).catch((err) =>
        console.error("[Prefs] Failed to record generation:", err)
      );
    }

    res.status(200).json({
      success: true,
      document: {
        id: documentId,
        documentType,
        title,
        content,
        wordCount,
        createdAt: savedDoc.createdAt.toISOString(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Generation failed";
    console.error("[Generate] Error:", message);
    res.status(500).json({ success: false, error: message });
  }
});

// ─── POST /api/generate/stream — Real-time SSE document streaming ─
router.post("/stream", requireAuth, async (req: AuthedRequest, res: Response) => {
  const { documentType, inputs, refineAction, existingContent } =
    req.body as GenerateRequest;
  const userId = req.user!.userId;

  if (!documentType || !inputs) {
    res.status(400).json({
      success: false,
      error: "documentType and inputs are required",
    });
    return;
  }

  if (!VALID_TYPES.includes(documentType)) {
    res.status(400).json({
      success: false,
      error: `Invalid documentType. Must be one of: ${VALID_TYPES.join(", ")}`,
    });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const abortController = new AbortController();
  let clientClosed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abortController.abort();
    }
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const title = deriveDocumentTitle(documentType, inputs);
    sendEvent({ type: "meta", documentType, title });

    let content: string;
    if (refineAction && existingContent) {
      console.log(`[Generate:Stream] Refine action: ${refineAction} on ${documentType}`);
      content = await streamRefineWithAI(
        documentType,
        refineAction,
        existingContent,
        (delta) => sendEvent({ type: "chunk", delta }),
        abortController.signal
      );
    } else {
      console.log(`[Generate:Stream] Fresh generation: ${documentType} for user ${userId}`);
      const ctx = await getPromptContext(userId);
      content = await streamGenerateWithAI(
        documentType,
        inputs,
        ctx,
        (delta) => sendEvent({ type: "chunk", delta }),
        abortController.signal
      );
    }

    if (clientClosed || !content.trim()) {
      res.end();
      return;
    }

    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const documentId = uuidv4();

    const savedDoc = await GeneratedDocument.create({
      documentId,
      userId,
      documentType,
      title,
      inputs,
      content,
      wordCount,
    });

    if (!refineAction) {
      recordGeneration(userId, documentType, inputs).catch((err) =>
        console.error("[Prefs] Failed to record generation:", err)
      );
    }

    sendEvent({
      type: "done",
      document: {
        id: documentId,
        documentType,
        title,
        content,
        wordCount,
        createdAt: savedDoc.createdAt.toISOString(),
      },
    });
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Generation failed";
    console.error("[Generate:Stream] Error:", message);
    sendEvent({ type: "error", error: message });
    res.end();
  }
});

export default router;
