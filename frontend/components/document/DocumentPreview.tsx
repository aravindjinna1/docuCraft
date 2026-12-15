"use client";

import { useState, useRef, useEffect } from "react";
import {
  RefreshCw,
  Scissors,
  SlidersHorizontal,
  FileText,
  Download,
  Copy,
  Check,
  Pencil,
  Eye,
  Square,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { GeneratedDocResult, RefineAction } from "@/types";
import { apiDownloadDocx, apiDownloadPdf } from "@/lib/api";
import { triggerBlobDownload, toSafeFilename } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { DOC_TYPE_MAP } from "@/lib/constants";
import { DocTypeIcon } from "@/components/ui/DocTypeIcon";

const RichTextEditor = dynamic(
  () => import("@/components/editor/RichTextEditor").then((mod) => mod.RichTextEditor),
  { ssr: false }
);

interface Props {
  document: GeneratedDocResult;
  onRefine: (action: RefineAction, currentContent: string) => void;
  isRefining: boolean;
  isStreaming?: boolean;
  onStopStreaming?: () => void;
}

const REFINE_ACTIONS: {
  action: RefineAction;
  label: string;
  icon: React.ReactNode;
  hint: string;
}[] = [
  {
    action: "regenerate",
    label: "Regenerate",
    icon: <RefreshCw size={13} />,
    hint: "Same inputs, fresh draft",
  },
  {
    action: "shorten",
    label: "Shorten",
    icon: <Scissors size={13} />,
    hint: "Condense while preserving key information",
  },
  {
    action: "improve_tone",
    label: "Improve Tone",
    icon: <SlidersHorizontal size={13} />,
    hint: "Stronger phrasing and cadence",
  },
  {
    action: "make_formal",
    label: "Make Formal",
    icon: <FileText size={13} />,
    hint: "Executive-level formal register",
  },
];

export function DocumentPreview({
  document,
  onRefine,
  isRefining,
  isStreaming = false,
  onStopStreaming,
}: Props) {
  const [editedContent, setEditedContent] = useState(document.content);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<"pdf" | "docx" | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isEditing || isStreaming) {
      setEditedContent(document.content);
    }
  }, [document.content, isEditing, isStreaming]);

  useEffect(() => {
    if (isStreaming && isEditing) {
      setIsEditing(false);
    }
  }, [isStreaming, isEditing]);

  const config = DOC_TYPE_MAP[document.documentType];

  const handleCopy = async () => {
    const plainText = editedContent.replace(/<[^>]*>/g, "");
    await navigator.clipboard.writeText(plainText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleDownloadDocx = async () => {
    try {
      setDownloading("docx");
      const plainText = editedContent.replace(/<[^>]*>/g, "");
      const blob = await apiDownloadDocx(
        plainText,
        document.title,
        document.documentType
      );
      triggerBlobDownload(blob, toSafeFilename(document.title, "docx"));
    } catch (e) {
      console.error("DOCX download failed:", e);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading("pdf");
      const result = await apiDownloadPdf(editedContent, document.title);

      if (result.blob) {
        triggerBlobDownload(result.blob, toSafeFilename(document.title, "pdf"));
      } else if (result.html) {
        const iframe = window.document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        window.document.body.appendChild(iframe);
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(result.html);
          doc.close();
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => iframe.remove(), 1000);
          }, 300);
        } else {
          iframe.remove();
        }
      }
    } catch (e) {
      console.error("PDF download failed:", e);
    } finally {
      setDownloading(null);
    }
  };

  const busy = isStreaming || isRefining;

  return (
    <div className="view-card flex flex-col h-full rounded-2xl overflow-hidden fade-in">
      {/* Header bar */}
      <div
        className="flex items-center justify-between gap-4 px-5 py-3.5 border-b shrink-0"
        style={{
          background: "var(--surface-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <DocTypeIcon type={document.documentType} size="sm" />
          <div className="min-w-0">
            <h3
              className="text-sm font-semibold truncate"
              style={{ color: "var(--text-primary)" }}
            >
              {document.title}
            </h3>
            <p className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
              {config?.shortLabel ?? document.documentType} · {document.wordCount} words
              {isStreaming && (
                <span className="ml-2 font-medium" style={{ color: "var(--accent)" }}>
                  · Streaming…
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isStreaming && onStopStreaming ? (
            <button
              onClick={onStopStreaming}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all duration-150 hover:opacity-90"
              style={{
                background: "var(--error-dim)",
                color: "var(--error)",
                border: "1px solid rgba(220, 38, 38, 0.2)",
              }}
            >
              <Square size={11} fill="currentColor" />
              Stop
            </button>
          ) : (
            <>
              <button
                onClick={handleCopy}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all duration-150 hover:bg-[var(--surface-hover)] disabled:opacity-50"
                style={{
                  background: "var(--surface-raised)",
                  color: copied ? "var(--success)" : "var(--text-secondary)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={isEditing ? () => setIsEditing(false) : handleEdit}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all duration-150 hover:bg-[var(--surface-hover)] disabled:opacity-50"
                style={{
                  background: isEditing ? "var(--accent-dim)" : "var(--surface-raised)",
                  color: isEditing ? "var(--accent)" : "var(--text-secondary)",
                  border: isEditing
                    ? "1px solid var(--border-emphasis)"
                    : "1px solid var(--border-subtle)",
                }}
              >
                {isEditing ? <Eye size={12} /> : <Pencil size={12} />}
                {isEditing ? "Preview" : "Edit"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Refine actions */}
      <div
        className="flex items-center gap-2 px-5 py-2.5 shrink-0 overflow-x-auto border-b"
        style={{
          background: "#FAFDFB",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span
          className="text-xs font-semibold shrink-0 mr-1"
          style={{ color: "var(--text-muted)" }}
        >
          Refine:
        </span>
        {REFINE_ACTIONS.map(({ action, label, icon, hint }) => (
          <button
            key={action}
            disabled={busy}
            onClick={() => onRefine(action, editedContent)}
            title={hint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-all duration-150 border hover:border-[var(--border-emphasis)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-accent)] disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: "#FFFFFF",
              borderColor: "var(--border-default)",
              color: busy ? "var(--text-muted)" : "var(--text-secondary)",
            }}
          >
            {isRefining && action === "regenerate" ? (
              <span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent spin" />
            ) : (
              icon
            )}
            {label}
          </button>
        ))}
      </div>

      {/* Editor / Preview area */}
      <div
        className="flex-1 overflow-y-auto"
        style={{ background: "var(--surface-base)" }}
      >
        {isRefining && !isStreaming ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 py-12">
            <div
              className="w-10 h-10 rounded-full border-2 border-t-transparent spin"
              style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
            />
            <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
              Refining your document…
            </p>
          </div>
        ) : (
          <div className="p-5 sm:p-6 mx-auto" style={{ maxWidth: 680 }}>
            {isEditing ? (
              <RichTextEditor
                content={editedContent}
                onChange={setEditedContent}
                placeholder="Edit your document…"
                minHeight={400}
              />
            ) : (
              <div
                ref={contentRef}
                className="doc-paper p-7 sm:p-8 mx-auto"
                style={{ maxWidth: 640 }}
              >
                {isStreaming && !editedContent.trim() ? (
                  <div className="space-y-3 py-4">
                    <div className="h-4 w-2/3 rounded skeleton" />
                    <div className="h-4 w-full rounded skeleton" />
                    <div className="h-4 w-5/6 rounded skeleton" />
                    <div className="h-4 w-4/5 rounded skeleton" />
                    <p className="text-xs pt-2" style={{ color: "var(--text-muted)" }}>
                      Drafting your {config?.shortLabel?.toLowerCase() ?? "document"}…
                    </p>
                  </div>
                ) : (
                  <div
                    className="tiptap-rendered"
                    style={{
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontSize: 14,
                      lineHeight: 1.8,
                      color: "#0F2419",
                      whiteSpace: /<[a-z][\s\S]*>/i.test(editedContent) ? "normal" : "pre-wrap",
                    }}
                    dangerouslySetInnerHTML={{ __html: editedContent }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Download actions */}
      <div
        className="flex gap-3 p-4 shrink-0 border-t"
        style={{
          background: "var(--surface-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <Button
          onClick={handleDownloadDocx}
          loading={downloading === "docx"}
          disabled={!!downloading || busy}
          className="flex-1"
          size="md"
        >
          <Download size={14} />
          {downloading === "docx" ? "Preparing…" : "Download DOCX"}
        </Button>
        <Button
          variant="secondary"
          onClick={handleDownloadPdf}
          loading={downloading === "pdf"}
          disabled={!!downloading || busy}
          className="flex-1"
          size="md"
        >
          <Download size={14} />
          {downloading === "pdf" ? "Preparing…" : "Download PDF"}
        </Button>
      </div>
    </div>
  );
}
