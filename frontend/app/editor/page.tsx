"use client";

import { useState, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { v4 as uuidv4 } from "uuid";
import {
  Save,
  Download,
  FileText,
  Undo,
  Check,
  X,
  Loader2,
  Trash2,
} from "lucide-react";
import { useAuthMe } from "@/components/auth/useAuthMe";
import { RequireAuthNotice } from "@/components/auth/RequireAuthNotice";
import { Button } from "@/components/ui/Button";
import { apiDownloadDocx, apiDownloadPdf } from "@/lib/api";
import { triggerBlobDownload, toSafeFilename } from "@/lib/utils";

const RichTextEditor = dynamic(
  () =>
    import("@/components/editor/RichTextEditor").then(
      (mod) => mod.RichTextEditor
    ),
  { ssr: false }
);

interface SavedDraft {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

const STORAGE_KEY = "docuforge_manual_drafts";
const ACTIVE_DRAFT_KEY = "docucraft_manual_active_draft";

interface ActiveDraft {
  draftId: string | null;
  title: string;
  content: string;
  updatedAt: string;
}

function loadDrafts(): SavedDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveDrafts(drafts: SavedDraft[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // storage full — silently fail
  }
}

function loadActiveDraft(): ActiveDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACTIVE_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as ActiveDraft) : null;
  } catch {
    return null;
  }
}

function saveActiveDraft(draft: ActiveDraft | null) {
  if (typeof window === "undefined") return;
  try {
    if (!draft) {
      localStorage.removeItem(ACTIVE_DRAFT_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage full — silently fail
  }
}

export default function ManualEditorPage() {
  const { loading: authLoading, loggedIn } = useAuthMe();

  const [title, setTitle] = useState("Untitled Document");
  const [content, setContent] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<"pdf" | "docx" | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [showSaves, setShowSaves] = useState(false);
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [autosaveNote, setAutosaveNote] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setDrafts(loadDrafts());
    const active = loadActiveDraft();
    if (active && (active.content.trim() || active.title !== "Untitled Document")) {
      setTitle(active.title || "Untitled Document");
      setContent(active.content || "");
      setDraftId(active.draftId ?? null);
      setAutosaveNote("Restored unsaved draft");
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || authLoading || loggedIn === false) return;
    const hasChanges =
      content.replace(/<[^>]*>/g, "").trim().length > 0 ||
      (title.trim().length > 0 && title.trim() !== "Untitled Document");

    const timer = setTimeout(() => {
      if (!hasChanges) {
        saveActiveDraft(null);
        setAutosaveNote(null);
        return;
      }
      saveActiveDraft({
        draftId,
        title,
        content,
        updatedAt: new Date().toISOString(),
      });
      setAutosaveNote("Autosaved locally");
    }, 400);

    return () => clearTimeout(timer);
  }, [title, content, draftId, hydrated, authLoading, loggedIn]);

  const wordCount = content
    ? content.replace(/<[^>]*>/g, "").split(/\s+/).filter(Boolean).length
    : 0;

  const handleSave = useCallback(() => {
    setSaving(true);
    const draftsList = loadDrafts();
    const now = new Date().toISOString();
    const id = draftId || uuidv4();

    const existingIdx = draftsList.findIndex((d) => d.id === id);
    const entry: SavedDraft = { id, title, content, updatedAt: now };

    if (existingIdx >= 0) {
      draftsList[existingIdx] = entry;
    } else {
      draftsList.unshift(entry);
    }

    saveDrafts(draftsList);
    setDraftId(id);
    setDrafts(draftsList);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setSaving(false);
  }, [title, content, draftId]);

  const loadDraft = useCallback((draft: SavedDraft) => {
    setTitle(draft.title);
    setContent(draft.content);
    setDraftId(draft.id);
    setShowSaves(false);
  }, []);

  const deleteDraft = useCallback(
    (id: string) => {
      const filtered = drafts.filter((d) => d.id !== id);
      saveDrafts(filtered);
      setDrafts(filtered);
      if (draftId === id) {
        setDraftId(null);
      }
    },
    [drafts, draftId]
  );

  const handleNew = useCallback(() => {
    setTitle("Untitled Document");
    setContent("");
    setDraftId(null);
    saveActiveDraft(null);
    setAutosaveNote(null);
  }, []);

  const handleDownloadDocx = async () => {
    try {
      setDownloading("docx");
      const plainText = content.replace(/<[^>]*>/g, "");
      const blob = await apiDownloadDocx(plainText, title, "custom");
      triggerBlobDownload(blob, toSafeFilename(title, "docx"));
    } catch (e) {
      console.error("DOCX download failed:", e);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading("pdf");
      const result = await apiDownloadPdf(content, title);
      if (result.blob) {
        triggerBlobDownload(result.blob, toSafeFilename(title, "pdf"));
      } else if (result.html) {
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);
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

  if (!authLoading && loggedIn === false) {
    return (
      <div className="max-w-md mx-auto">
        <RequireAuthNotice
          on
          message="Please login to use the Manual Document Editor."
        />
      </div>
    );
  }

  return (
    <div className="view-card h-full flex flex-col max-w-5xl mx-auto w-full rounded-2xl overflow-hidden fade-in">
      {/* Top toolbar */}
      <div
        className="flex items-center gap-3 px-5 py-3.5 shrink-0 flex-wrap border-b"
        style={{
          background: "var(--surface-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {/* Title input */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 min-w-[200px] text-sm font-semibold bg-transparent outline-none border-none"
          style={{ color: "var(--text-primary)" }}
          placeholder="Document title…"
        />

        <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
          {wordCount} words{autosaveNote ? ` · ${autosaveNote}` : ""}
        </span>

        <div className="flex items-center gap-1.5 ml-auto">
          {/* Saved drafts dropdown */}
          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowSaves(!showSaves)}
            >
              <FileText size={13} />
              Drafts ({drafts.length})
            </Button>
            {showSaves && (
              <div
                className="absolute top-full right-0 mt-1.5 w-72 rounded-xl overflow-hidden z-50"
                style={{
                  background: "var(--surface-card)",
                  border: "1px solid var(--border-default)",
                  boxShadow: "var(--shadow-panel)",
                }}
              >
                <div className="max-h-64 overflow-y-auto">
                  {drafts.length === 0 ? (
                    <div className="p-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                      No saved drafts yet
                    </div>
                  ) : (
                    drafts.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center gap-2 px-3.5 py-2.5 border-b cursor-pointer transition-colors hover:bg-[var(--surface-raised)]"
                        style={{
                          borderColor: "var(--border-subtle)",
                          background:
                            d.id === draftId
                              ? "var(--surface-active)"
                              : "transparent",
                        }}
                        onClick={() => loadDraft(d)}
                      >
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-xs font-semibold truncate"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {d.title}
                          </p>
                          <p
                            className="text-[11px] tabular-nums"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {new Date(d.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteDraft(d.id);
                          }}
                          className="p-1.5 rounded-md cursor-pointer transition-colors hover:bg-[var(--error-dim)] hover:text-[var(--error)]"
                          style={{ color: "var(--text-muted)" }}
                          title="Delete draft"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Button variant="ghost" size="sm" onClick={handleNew}>
            <FileText size={13} />
            New
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleSave}
            loading={saving}
          >
            {saved ? (
              <>
                <Check size={13} />
                Saved
              </>
            ) : (
              <>
                <Save size={13} />
                Save
              </>
            )}
          </Button>

          <Button
            size="sm"
            onClick={handleDownloadDocx}
            loading={downloading === "docx"}
            disabled={!!downloading}
          >
            <Download size={13} />
            DOCX
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadPdf}
            loading={downloading === "pdf"}
            disabled={!!downloading}
          >
            <Download size={13} />
            PDF
          </Button>
        </div>
      </div>

      {/* Editor area */}
      <div
        className="flex-1 overflow-y-auto"
        style={{ background: "var(--surface-base)" }}
      >
        <div className="p-5 sm:p-6 mx-auto" style={{ maxWidth: 700 }}>
          <RichTextEditor
            content={content}
            onChange={setContent}
            placeholder="Start writing your document…"
            minHeight={500}
          />
        </div>
      </div>
    </div>
  );
}

