"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  FileText,
  TrendingUp,
  ArrowRight,
  SlidersHorizontal,
  ChevronRight,
  BookOpen,
} from "lucide-react";
import { apiGetRecent, apiGetPreferences } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthContext";

import type { HistoryItem, PersonalizationData } from "@/types";
import { DOC_TYPE_MAP, DOC_TYPES } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";
import { AuthButtons } from "@/components/auth/AuthButtons";
import { DocTypeIcon } from "@/components/ui/DocTypeIcon";
import ErrorBoundary from "@/components/common/ErrorBoundary";

export default function DashboardPage() {
  const { loading: authLoading, loggedIn } = useAuth();
  const [recent, setRecent] = useState<HistoryItem[]>([]);
  const [prefs, setPrefs] = useState<PersonalizationData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!loggedIn) {
      setRecent([]);
      setPrefs(null);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    Promise.all([
      apiGetRecent(6).catch(() => []),
      apiGetPreferences().catch(() => null),
    ]).then(([r, p]) => {
      if (cancelled) return;
      setRecent(r);
      setPrefs(p);
      setDataLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, loggedIn]);

  const loading = authLoading || dataLoading;

  const totalDocs = prefs
    ? Object.values(prefs.documentTypeCounts).reduce((a, b) => a + b, 0)
    : 0;

  const suggestedTypes = (prefs?.suggestedTypes ?? [])
    .slice(0, 4)
    .map((id) => DOC_TYPE_MAP[id])
    .filter(Boolean);

  // Always fill 4 featured slots (2x2) so layout alignment never shifts
  const featuredTypes = [
    ...suggestedTypes,
    ...DOC_TYPES.filter((t) => !suggestedTypes.some((s) => s.id === t.id)),
  ].slice(0, 4);
  const featuredIds = new Set(featuredTypes.map((t) => t.id));
  const secondaryTypes = DOC_TYPES.filter((t) => !featuredIds.has(t.id));

  return (
    <ErrorBoundary>
      <div className="w-full space-y-6 fade-in">
        {/* ── Row 1: Top Editorial Split ────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Welcome Banner (7 cols) */}
          <div
            className="lg:col-span-7 view-card relative rounded-3xl overflow-hidden p-7 sm:p-8 flex flex-col justify-between"
            style={{
              background:
                "linear-gradient(135deg, #FFFFFF 0%, #F4FBF7 58%, #E4F6EC 100%)",
            }}
          >
            <div>
              <p
                className="text-xs font-semibold tracking-wide mb-3"
                style={{ color: "var(--text-accent)" }}
              >
                Document Studio
              </p>
              <h2
                className="text-2xl sm:text-[32px] font-bold tracking-tight leading-[1.2] mb-3 max-w-xl"
                style={{ color: "var(--text-primary)", textWrap: "balance" }}
              >
                Professional documents,{" "}
                <span style={{ color: "var(--accent)" }}>written in seconds.</span>
              </h2>
              <p
                className="text-sm mb-7 max-w-lg leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Create polished emails, cover letters, leave requests, proposals,
                and formatted agreements tailored to your inputs and tone.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href={loggedIn ? "/generate" : "/login"}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5"
                style={{
                  background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                  boxShadow: "0 6px 18px rgba(5, 150, 105, 0.24)",
                }}
              >
                <FilePlus2 size={15} />
                Generate a document
              </Link>
              <div className="flex items-center gap-2">
                {authLoading ? (
                  <div className="h-9 w-36 rounded-xl skeleton" />
                ) : (
                  <AuthButtons />
                )}
              </div>
            </div>
          </div>

          {/* Workspace Snapshot (5 cols) */}
          <div className="lg:col-span-5 view-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h3
                className="text-sm font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Workspace Snapshot
              </h3>
              <Link
                href="/settings"
                className="text-xs font-semibold transition-colors hover:underline"
                style={{ color: "var(--accent)" }}
              >
                Preferences
              </Link>
            </div>

            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
              <SnapshotRow
                label="Documents generated"
                value={loading ? "—" : String(totalDocs)}
                icon={<FileText size={16} strokeWidth={1.9} />}
                loading={loading}
              />
              <SnapshotRow
                label="Most used format"
                value={
                  loading
                    ? "—"
                    : prefs?.mostUsedDocumentType
                      ? DOC_TYPE_MAP[prefs.mostUsedDocumentType]?.shortLabel ?? "—"
                      : "None yet"
                }
                icon={<TrendingUp size={16} strokeWidth={1.9} />}
                loading={loading}
              />
              <SnapshotRow
                label="Preferred tone"
                value={
                  loading
                    ? "—"
                    : prefs?.preferredTone
                      ? prefs.preferredTone.charAt(0).toUpperCase() +
                        prefs.preferredTone.slice(1)
                      : "Not set"
                }
                icon={<SlidersHorizontal size={16} strokeWidth={1.9} />}
                loading={loading}
              />
            </div>
          </div>
        </section>

        {/* ── Row 2: Recent Documents + Featured Formats (Equal Height) ── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left (7 cols): Recent Documents */}
          <div className="lg:col-span-7 view-card rounded-3xl p-6 sm:p-7 flex flex-col">
            <div className="flex items-center justify-between mb-5 shrink-0">
              <div>
                <h3
                  className="text-base font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  Recent Documents
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  Your latest drafts and exported files
                </p>
              </div>
              {loggedIn === true ? (
                <Link
                  href="/history"
                  className="inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  View all <ArrowRight size={13} />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="text-xs font-semibold transition-colors hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  Sign in to sync
                </Link>
              )}
            </div>

            {loading ? (
              <div className="space-y-3 flex-1">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-14 rounded-2xl skeleton" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="space-y-1.5 flex-1">
                {recent.map((doc) => (
                  <RecentDocRow key={doc.documentId} doc={doc} />
                ))}
              </div>
            )}
          </div>

          {/* Right (5 cols): Featured 2x2 Quick Launch */}
          <div className="lg:col-span-5 view-card rounded-3xl p-6 sm:p-7 flex flex-col">
            <div className="flex items-center justify-between mb-5 shrink-0">
              <div>
                <h3
                  className="text-base font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  {suggestedTypes.length > 0 ? "Recommended Formats" : "Popular Formats"}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  One-click launch into your most-used studios
                </p>
              </div>
              <Link
                href="/generate"
                className="inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline shrink-0"
                style={{ color: "var(--accent)" }}
              >
                All {DOC_TYPES.length} <ArrowRight size={13} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {featuredTypes.map((cfg) => (
                <Link
                  key={cfg.id}
                  href={`/generate?type=${cfg.id}`}
                  className="flex flex-col justify-between gap-3 p-4 rounded-2xl group transition-all duration-150 hover:-translate-y-0.5 hover:bg-white"
                  style={{
                    background: "#F5FAF7",
                    boxShadow: "0 1px 4px rgba(10, 68, 44, 0.04)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <DocTypeIcon type={cfg.id} size="md" />
                    <ChevronRight
                      size={15}
                      className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150"
                      style={{ color: "var(--accent)" }}
                    />
                  </div>
                  <div>
                    <p
                      className="text-sm font-semibold group-hover:text-[var(--accent)] transition-colors"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {cfg.shortLabel}
                    </p>
                    <p
                      className="text-xs line-clamp-2 mt-0.5 leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {cfg.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ── Row 3: Full-Width Remaining Formats Band ───────── */}
        <section className="view-card rounded-3xl p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
            <div>
              <h3
                className="text-base font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                More document formats
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                Select any format to open a tailored drafting workspace
              </p>
            </div>
            <Link
              href="/generate"
              className="inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline"
              style={{ color: "var(--accent)" }}
            >
              View all {DOC_TYPES.length} formats
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {secondaryTypes.map((cfg) => (
              <Link
                key={cfg.id}
                href={`/generate?type=${cfg.id}`}
                className="flex items-center gap-3 p-3.5 rounded-2xl transition-all duration-150 hover:-translate-y-0.5 hover:bg-white group"
                style={{
                  background: "#F5FAF7",
                  boxShadow: "0 1px 4px rgba(10, 68, 44, 0.04)",
                }}
              >
                <DocTypeIcon type={cfg.id} size="sm" />
                <div className="flex-1 min-w-0">
                  <p
                    className="text-xs font-semibold truncate group-hover:text-[var(--accent)] transition-colors"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {cfg.shortLabel}
                  </p>
                  <p
                    className="text-[11px] truncate mt-0.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {cfg.description}
                  </p>
                </div>
                <ChevronRight
                  size={14}
                  className="shrink-0 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150"
                  style={{ color: "var(--accent)" }}
                />
              </Link>
            ))}

            {/* 8th balanced tile linking to Templates */}
            <Link
              href="/templates"
              className="flex items-center gap-3 p-3.5 rounded-2xl transition-all duration-150 hover:-translate-y-0.5 group"
              style={{
                background: "linear-gradient(135deg, #E8F6EE 0%, #F4FBF7 100%)",
                boxShadow: "0 1px 4px rgba(10, 68, 44, 0.04)",
              }}
            >
              <div
                className="icon-frame-emerald w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ color: "var(--accent)" }}
              >
                <BookOpen size={16} strokeWidth={1.9} />
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className="text-xs font-semibold truncate group-hover:text-[var(--accent)] transition-colors"
                  style={{ color: "var(--text-primary)" }}
                >
                  Templates Library
                </p>
                <p
                  className="text-[11px] truncate mt-0.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Browse ready structures
                </p>
              </div>
              <ArrowRight
                size={14}
                className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                style={{ color: "var(--accent)" }}
              />
            </Link>
          </div>
        </section>
      </div>
    </ErrorBoundary>
  );
}

function SnapshotRow({
  label,
  value,
  icon,
  loading,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  loading: boolean;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl transition-colors hover:bg-[#E7F4EC]"
      style={{ background: "#F3F8F5" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="icon-frame-emerald w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ color: "var(--accent)" }}
        >
          {icon}
        </div>
        <span
          className="text-xs font-medium truncate"
          style={{ color: "var(--text-secondary)" }}
        >
          {label}
        </span>
      </div>
      {loading ? (
        <div className="h-5 w-16 skeleton rounded-md" />
      ) : (
        <span
          className="text-sm font-bold tabular-nums shrink-0"
          style={{ color: "var(--text-primary)" }}
        >
          {value}
        </span>
      )}
    </div>
  );
}

function RecentDocRow({ doc }: { doc: HistoryItem }) {
  const cfg = DOC_TYPE_MAP[doc.documentType];

  return (
    <Link
      href="/history"
      className="flex items-center gap-3.5 px-3.5 py-3 rounded-2xl transition-all duration-150 hover:bg-[#F3F8F5] group"
    >
      <DocTypeIcon type={doc.documentType} size="sm" />

      <div className="flex-1 min-w-0">
        <p
          className="text-sm font-semibold truncate group-hover:text-[var(--accent)] transition-colors"
          style={{ color: "var(--text-primary)" }}
        >
          {doc.title}
        </p>
        <p className="text-xs tabular-nums mt-0.5" style={{ color: "var(--text-muted)" }}>
          {cfg?.shortLabel ?? doc.documentType} · {doc.wordCount} words
        </p>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
          {timeAgo(doc.createdAt)}
        </span>
        <ArrowRight
          size={14}
          className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150"
          style={{ color: "var(--accent)" }}
        />
      </div>
    </Link>
  );
}

function EmptyState() {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center py-10 px-6 rounded-2xl text-center"
      style={{ background: "#F5FAF7" }}
    >
      <div className="icon-frame-emerald w-12 h-12 rounded-2xl flex items-center justify-center mb-3.5">
        <FileText size={20} style={{ color: "var(--accent)" }} />
      </div>
      <p className="text-sm font-semibold mb-1" style={{ color: "var(--text-primary)" }}>
        No documents yet
      </p>
      <p className="text-xs mb-5 max-w-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
        Generate your first business email, cover letter, or proposal to see it appear here.
      </p>
      <Link
        href="/generate"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5"
        style={{
          background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
          boxShadow: "0 4px 12px rgba(5, 150, 105, 0.22)",
        }}
      >
        <FilePlus2 size={14} />
        Create first document
      </Link>
    </div>
  );
}
