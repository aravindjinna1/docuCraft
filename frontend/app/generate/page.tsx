"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ChevronRight, Check, ArrowLeft, RotateCcw } from "lucide-react";
import type {
  DocumentType,
  AnyDocumentInputs,
  GeneratedDocResult,
  RefineAction,
  PersonalizationData,
} from "@/types";
import { DOC_TYPES, DOC_TYPE_MAP } from "@/lib/constants";
import { apiGenerateStream, apiRefineStream, apiGetPreferences } from "@/lib/api";
import { EmailForm } from "@/components/forms/EmailForm";
import { CoverLetterForm } from "@/components/forms/CoverLetterForm";
import { LeaveLetterForm } from "@/components/forms/LeaveLetterForm";
import { ResignationLetterForm } from "@/components/forms/ResignationLetterForm";
import { ResumeForm } from "@/components/forms/ResumeForm";
import { CustomDocumentForm } from "@/components/forms/CustomDocumentForm";
import { MemoForm } from "@/components/forms/MemoForm";
import { ProposalForm } from "@/components/forms/ProposalForm";
import { AgreementForm } from "@/components/forms/AgreementForm";
import { MeetingMinutesForm } from "@/components/forms/MeetingMinutesForm";
import { ReportForm } from "@/components/forms/ReportForm";
import { DocumentPreview } from "@/components/document/DocumentPreview";
import { DocTypeIcon } from "@/components/ui/DocTypeIcon";
import { useAuthMe } from "@/components/auth/useAuthMe";
import { RequireAuthNotice } from "@/components/auth/RequireAuthNotice";

type Step = "select" | "form" | "preview";

const CAREER_IDS: DocumentType[] = [
  "email",
  "cover_letter",
  "leave_letter",
  "resignation_letter",
  "resume",
];

const BUSINESS_IDS: DocumentType[] = [
  "proposal",
  "memo",
  "agreement",
  "meeting_minutes",
  "report",
  "custom",
];

const VALID_DOC_TYPES = new Set<string>(DOC_TYPES.map((d) => d.id));
const DRAFT_KEY_PREFIX = "docucraft_form_draft_";

function loadFormDraft(docType: DocumentType): Record<string, string> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${DRAFT_KEY_PREFIX}${docType}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function saveFormDraft(docType: DocumentType, values: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    const hasContent = Object.values(values).some((v) => String(v ?? "").trim().length > 0);
    if (!hasContent) {
      localStorage.removeItem(`${DRAFT_KEY_PREFIX}${docType}`);
      return;
    }
    localStorage.setItem(`${DRAFT_KEY_PREFIX}${docType}`, JSON.stringify(values));
  } catch {
    // ignore storage full errors
  }
}

function clearFormDraft(docType: DocumentType) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${DRAFT_KEY_PREFIX}${docType}`);
  } catch {
    // ignore
  }
}

export default function GeneratePage() {
  const { loading: authLoading, loggedIn } = useAuthMe();

  const [step, setStep] = useState<Step>("select");
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const [templateTitle, setTemplateTitle] = useState<string | null>(null);
  const [lastInputs, setLastInputs] = useState<AnyDocumentInputs | null>(null);
  const [result, setResult] = useState<GeneratedDocResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PersonalizationData | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string> | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const [formResetTick, setFormResetTick] = useState(0);

  const streamAbortRef = useRef<AbortController | null>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!authLoading && loggedIn === false) return;

    apiGetPreferences()
      .then(setPrefs)
      .catch(() => null);
  }, [authLoading, loggedIn]);

  // Read ?type=... and ?title=... shortcuts on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const typeParam = params.get("type");
    const titleParam = params.get("title");
    if (typeParam && VALID_DOC_TYPES.has(typeParam)) {
      const typed = typeParam as DocumentType;
      setSelectedType(typed);
      setTemplateTitle(titleParam || null);
      const saved = loadFormDraft(typed);
      setDraftValues(saved);
      setAutosaveStatus(saved ? "Restored unsaved draft" : null);
      setStep("form");
    }
  }, []);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, []);

  const handleSelectType = (type: DocumentType) => {
    setSelectedType(type);
    setTemplateTitle(null);
    setResult(null);
    setError(null);
    const saved = loadFormDraft(type);
    setDraftValues(saved);
    setAutosaveStatus(saved ? "Restored unsaved draft" : null);
    setFormResetTick((t) => t + 1);
    setStep("form");
  };

  const handleFormInput = useCallback(
    (e: React.FormEvent<HTMLDivElement>) => {
      if (!selectedType) return;
      const formEl = e.currentTarget.querySelector("form");
      if (!formEl) return;

      const formData = new FormData(formEl);
      const snapshot: Record<string, string> = {};
      formData.forEach((value, key) => {
        if (typeof value === "string") snapshot[key] = value;
      });

      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      draftTimerRef.current = setTimeout(() => {
        saveFormDraft(selectedType, snapshot);
        setDraftValues(snapshot);
        setAutosaveStatus("Draft autosaved locally");
      }, 400);
    },
    [selectedType]
  );

  const handleClearDraft = () => {
    if (!selectedType) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    clearFormDraft(selectedType);
    setDraftValues(null);
    setAutosaveStatus(null);
    setFormResetTick((t) => t + 1);
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setIsStreaming(false);
    setIsGenerating(false);
    setIsRefining(false);
  };

  const handleFormSubmit = async (inputs: AnyDocumentInputs) => {
    if (!selectedType) return;
    setLastInputs(inputs);
    setError(null);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    const initialTitle = DOC_TYPE_MAP[selectedType]?.label ?? "Document";
    setResult({
      id: "streaming",
      documentType: selectedType,
      title: initialTitle,
      content: "",
      wordCount: 0,
      createdAt: new Date().toISOString(),
    });
    setStep("preview");
    setIsGenerating(true);
    setIsStreaming(true);

    let streamedText = "";

    try {
      const doc = await apiGenerateStream(selectedType, inputs, {
        signal: controller.signal,
        onMeta: (meta) => {
          setResult((prev) =>
            prev ? { ...prev, title: meta.title, documentType: meta.documentType } : prev
          );
        },
        onChunk: (delta) => {
          streamedText += delta;
          const words = streamedText.split(/\s+/).filter(Boolean).length;
          setResult((prev) =>
            prev ? { ...prev, content: streamedText, wordCount: words } : prev
          );
        },
      });
      setResult(doc);
      clearFormDraft(selectedType);
      setDraftValues(null);
      setAutosaveStatus(null);
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === "AbortError") {
        if (!streamedText.trim()) {
          setStep("form");
          setResult(null);
        }
      } else {
        const msg = e instanceof Error ? e.message : "Generation failed";
        setError(msg);
        if (!streamedText.trim()) {
          setStep("form");
          setResult(null);
        }
      }
    } finally {
      streamAbortRef.current = null;
      setIsStreaming(false);
      setIsGenerating(false);
    }
  };

  const handleRefine = async (action: RefineAction, currentContent: string) => {
    if (!selectedType || !lastInputs) return;
    setError(null);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    setIsRefining(true);
    setIsStreaming(true);

    let refinedText = "";

    try {
      const doc = await apiRefineStream(
        selectedType,
        lastInputs,
        action,
        currentContent,
        {
          signal: controller.signal,
          onChunk: (delta) => {
            refinedText += delta;
            const words = refinedText.split(/\s+/).filter(Boolean).length;
            setResult((prev) =>
              prev ? { ...prev, content: refinedText, wordCount: words } : prev
            );
          },
        }
      );
      setResult(doc);
    } catch (e: unknown) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        const msg = e instanceof Error ? e.message : "Refinement failed";
        setError(msg);
      }
    } finally {
      streamAbortRef.current = null;
      setIsStreaming(false);
      setIsRefining(false);
    }
  };

  const suggestedTypes = (prefs?.suggestedTypes ?? []).slice(0, 3);
  const careerTypes = CAREER_IDS.map((id) => DOC_TYPE_MAP[id]).filter(Boolean);
  const businessTypes = BUSINESS_IDS.map((id) => DOC_TYPE_MAP[id]).filter(Boolean);

  if (!authLoading && loggedIn === false) {
    return (
      <div className="max-w-md mx-auto">
        <RequireAuthNotice on />
      </div>
    );
  }

  const STEPS: { key: Step; label: string }[] = [
    { key: "select", label: "Choose type" },
    { key: "form", label: "Fill details" },
    { key: "preview", label: "Preview & export" },
  ];
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const mergedDefaults: Record<string, string> = selectedType
    ? {
        ...((prefs?.lastUsedInputs?.[selectedType] as Record<string, string>) ?? {}),
        ...(draftValues ?? {}),
      }
    : {};

  return (
    <div className="max-w-5xl mx-auto flex flex-col h-full">
      {/* Stepper */}
      <div className="view-card inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl mb-7 shrink-0 self-start">
        {STEPS.map((s, i) => {
          const isDone = i < stepIndex;
          const isActive = i === stepIndex;
          return (
            <div key={s.key} className="flex items-center gap-2.5">
              {i > 0 && (
                <ChevronRight size={13} style={{ color: "var(--text-muted)" }} />
              )}
              <div className="flex items-center gap-2">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 tabular-nums"
                  style={{
                    background: isDone || isActive ? "var(--accent)" : "var(--surface-raised)",
                    color: isDone || isActive ? "white" : "var(--text-muted)",
                  }}
                >
                  {isDone ? <Check size={11} strokeWidth={2.5} /> : i + 1}
                </div>
                <span
                  className="text-xs font-semibold hidden sm:block whitespace-nowrap"
                  style={{
                    color: isActive ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  {s.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Step: Select ──────────────────────────────────────── */}
      {step === "select" && (
        <div className="flex-1 overflow-y-auto space-y-8 pb-6 fade-in">
          {suggestedTypes.length > 0 && (
            <section>
              <div className="mb-3.5">
                <h2
                  className="text-sm font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Suggested for you
                </h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  Based on your recent drafting activity
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {suggestedTypes.map((id) => {
                  const cfg = DOC_TYPE_MAP[id];
                  if (!cfg) return null;
                  return (
                    <DocTypeCard
                      key={cfg.id}
                      cfg={cfg}
                      onSelect={handleSelectType}
                      highlighted
                    />
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <div className="mb-3.5">
              <h2
                className="text-sm font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Career & Correspondence
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Everyday professional communication and career documents
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {careerTypes.map((cfg) => (
                <DocTypeCard
                  key={cfg.id}
                  cfg={cfg}
                  onSelect={handleSelectType}
                />
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3.5">
              <h2
                className="text-sm font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Business, Operations & Custom
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Structured proposals, formal agreements, reports, and custom briefs
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {businessTypes.map((cfg) => (
                <DocTypeCard
                  key={cfg.id}
                  cfg={cfg}
                  onSelect={handleSelectType}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ── Step: Form ────────────────────────────────────────── */}
      {step === "form" && selectedType && (
        <div className="flex-1 overflow-y-auto fade-in">
          <div className="max-w-xl mx-auto pb-6">
            <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setStep("select")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors hover:text-[var(--accent)]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ArrowLeft size={13} />
                  Back
                </button>
                <span style={{ color: "var(--text-muted)" }}>·</span>
                <div className="flex items-center gap-2.5 min-w-0">
                  <DocTypeIcon type={selectedType} size="xs" />
                  <div className="min-w-0">
                    <h2
                      className="text-sm font-semibold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {DOC_TYPE_MAP[selectedType]?.label}
                    </h2>
                    {templateTitle && (
                      <p className="text-[11px] truncate" style={{ color: "var(--text-muted)" }}>
                        Starting from {templateTitle}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {(autosaveStatus || draftValues) && (
                <div className="flex items-center gap-2.5">
                  {autosaveStatus && (
                    <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {autosaveStatus}
                    </span>
                  )}
                  {draftValues && (
                    <button
                      type="button"
                      onClick={handleClearDraft}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer hover:underline"
                      style={{ color: "var(--accent)" }}
                    >
                      <RotateCcw size={11} />
                      Reset
                    </button>
                  )}
                </div>
              )}
            </div>

            <div
              className="view-card rounded-3xl p-6 sm:p-7"
              onInput={handleFormInput}
              onChange={handleFormInput}
            >
              <FormForType
                key={`${selectedType}-${formResetTick}`}
                docType={selectedType}
                defaultValues={mergedDefaults}
                onSubmit={handleFormSubmit}
                isLoading={isGenerating}
              />

              {error && !isGenerating && (
                <div
                  className="mt-4 p-3 rounded-xl text-xs font-medium"
                  style={{
                    background: "var(--error-dim)",
                    color: "var(--error)",
                  }}
                >
                  <strong>Error:</strong> {error}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Step: Preview ─────────────────────────────────────── */}
      {step === "preview" && result && selectedType && (
        <div className="flex-1 min-h-0 flex flex-col fade-in">
          <div className="flex items-center gap-3 mb-4 shrink-0">
            <button
              onClick={() => {
                if (isStreaming) handleStopStreaming();
                setStep("form");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)" }}
            >
              <ArrowLeft size={13} />
              Edit inputs
            </button>
          </div>

          {error && (
            <div
              className="mb-3 p-3 rounded-xl text-xs font-medium shrink-0"
              style={{
                background: "var(--error-dim)",
                color: "var(--error)",
              }}
            >
              {error}
            </div>
          )}

          <div className="flex-1 min-h-0">
            <DocumentPreview
              document={result}
              onRefine={handleRefine}
              isRefining={isRefining}
              isStreaming={isStreaming}
              onStopStreaming={handleStopStreaming}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ── DocTypeCard ──────────────────────────────────────────────────
function DocTypeCard({
  cfg,
  onSelect,
  highlighted,
}: {
  cfg: (typeof DOC_TYPES)[0];
  onSelect: (id: DocumentType) => void;
  highlighted?: boolean;
}) {
  return (
    <button
      onClick={() => onSelect(cfg.id)}
      className="view-card-interactive text-left p-5 rounded-2xl group cursor-pointer"
      style={{
        background: highlighted
          ? "linear-gradient(135deg, #FFFFFF 0%, #F1FAF5 100%)"
          : "#FFFFFF",
      }}
    >
      <div className="flex items-start gap-4">
        <DocTypeIcon type={cfg.id} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-semibold text-[14.5px] mb-1 group-hover:text-[var(--accent)] transition-colors"
              style={{ color: "var(--text-primary)" }}
            >
              {cfg.label}
            </h3>
            <ChevronRight
              size={15}
              className="shrink-0 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150"
              style={{ color: "var(--accent)" }}
            />
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            {cfg.description}
          </p>
        </div>
      </div>
    </button>
  );
}

// ── Form router ──────────────────────────────────────────────────
function FormForType({
  docType,
  defaultValues,
  onSubmit,
  isLoading,
}: {
  docType: DocumentType;
  defaultValues: Record<string, string>;
  onSubmit: (d: AnyDocumentInputs) => void;
  isLoading: boolean;
}) {
  const props = { defaultValues: defaultValues as never, onSubmit: onSubmit as never, isLoading };

  switch (docType) {
    case "email": return <EmailForm {...props} />;
    case "cover_letter": return <CoverLetterForm {...props} />;
    case "leave_letter": return <LeaveLetterForm {...props} />;
    case "resignation_letter": return <ResignationLetterForm {...props} />;
    case "resume": return <ResumeForm {...props} />;
    case "custom": return <CustomDocumentForm {...props} />;
    case "memo": return <MemoForm {...props} />;
    case "proposal": return <ProposalForm {...props} />;
    case "agreement": return <AgreementForm {...props} />;
    case "meeting_minutes": return <MeetingMinutesForm {...props} />;
    case "report": return <ReportForm {...props} />;
    default: return null;
  }
}
