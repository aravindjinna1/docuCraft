"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Search,
  Trash2,
  Download,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { apiGetHistory, apiGetDocument, apiDeleteDocument, apiDownloadDocx, isApiAuthError } from "@/lib/api";
import type { HistoryItem, HistoryItemFull, DocumentType } from "@/types";
import { DOC_TYPES, DOC_TYPE_MAP } from "@/lib/constants";
import { timeAgo, triggerBlobDownload, toSafeFilename } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { DocTypeIcon } from "@/components/ui/DocTypeIcon";
import { useAuthMe } from "@/components/auth/useAuthMe";
import { RequireAuthNotice } from "@/components/auth/RequireAuthNotice";

const TYPE_FILTERS: { value: "all" | DocumentType; label: string }[] = [
  { value: "all", label: "All types" },
  ...DOC_TYPES.map((d) => ({ value: d.id as DocumentType, label: d.shortLabel })),
];

export default function HistoryPage() {
  const { loading: authLoading, loggedIn } = useAuthMe();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filter, setFilter] = useState<"all" | DocumentType>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<HistoryItemFull | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchHistory = useCallback(
    async (page = 1) => {
      if (authLoading) return;
      if (loggedIn === false) {
        setAuthRequired(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const res = await apiGetHistory(
          page,
          15,
          filter === "all" ? undefined : filter,
          debouncedSearch || undefined
        );
        setAuthRequired(false);
        setItems(res.data);
        setPagination(res.pagination);
      } catch (e: unknown) {
        if (isApiAuthError(e)) {
          setAuthRequired(true);
          return;
        }
        console.error("Failed to load history:", e);
      } finally {
        setLoading(false);
      }
    },
    [authLoading, loggedIn, filter, debouncedSearch]
  );

  useEffect(() => {
    fetchHistory(1);
  }, [fetchHistory]);

  const handleView = async (documentId: string) => {
    setViewLoading(true);
    try {
      const doc = await apiGetDocument(documentId);
      setSelectedDoc(doc);
    } catch (e: unknown) {
      if (isApiAuthError(e)) {
        setAuthRequired(true);
        return;
      }
      console.error("Failed to load document:", e);
    } finally {
      setViewLoading(false);
    }
  };

  const handleDelete = async (documentId: string) => {
    if (!confirm("Delete this document? This cannot be undone.")) return;
    setDeletingId(documentId);
    try {
      await apiDeleteDocument(documentId);
      setItems((prev) => prev.filter((d) => d.documentId !== documentId));
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
      }));
      if (selectedDoc?.documentId === documentId) setSelectedDoc(null);
    } catch (e: unknown) {
      if (isApiAuthError(e)) {
        setAuthRequired(true);
        return;
      }
      console.error("Delete failed:", e);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (item: HistoryItem) => {
    try {
      const content =
        selectedDoc?.documentId === item.documentId && selectedDoc.content
          ? selectedDoc.content
          : (await apiGetDocument(item.documentId)).content;
      const blob = await apiDownloadDocx(content, item.title, item.documentType);
      triggerBlobDownload(blob, toSafeFilename(item.title, "docx"));
    } catch (e: unknown) {
      if (isApiAuthError(e)) {
        setAuthRequired(true);
        return;
      }
      console.error("Download failed:", e);
    }
  };

  const filtered = items;

  if (!authLoading && (loggedIn === false || authRequired)) {
    return (
      <div className="max-w-md mx-auto">
        <RequireAuthNotice on message="Please login to view your document history." />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col fade-in">
      {/* ── Toolbar ────────────────────────────────────────── */}
      <div className="view-card rounded-2xl p-4 mb-5 shrink-0 space-y-3">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-0">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              placeholder="Search saved documents by title…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input pl-10"
              style={{ height: 38 }}
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchHistory(pagination.page)}
            title="Refresh"
          >
            <RefreshCw size={13} />
            Refresh
          </Button>
        </div>

        {/* Type filter tabs */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          {TYPE_FILTERS.map((f) => {
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer"
                style={{
                  background: active ? "var(--accent)" : "transparent",
                  color: active ? "#FFFFFF" : "var(--text-secondary)",
                  boxShadow: active ? "0 2px 6px rgba(5, 150, 105, 0.2)" : "none",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Count ──────────────────────────────────────────── */}
      <p
        className="text-xs font-medium mb-3 px-1 shrink-0 tabular-nums"
        style={{ color: "var(--text-muted)" }}
      >
        {loading
          ? "Loading documents…"
          : `${pagination.total} document${pagination.total !== 1 ? "s" : ""} total`}
      </p>

      {/* ── Content ────────────────────────────────────────── */}
      <div className="flex gap-5 flex-1 min-h-0">
        {/* List */}
        <div className="flex-1 min-w-0 flex flex-col">
          {loading ? (
            <div className="space-y-2.5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-16 rounded-2xl skeleton" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyHistory hasFilter={filter !== "all" || !!search} />
          ) : (
            <>
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                {filtered.map((doc) => (
                  <HistoryRow
                    key={doc.documentId}
                    doc={doc}
                    isSelected={selectedDoc?.documentId === doc.documentId}
                    isDeleting={deletingId === doc.documentId}
                    onView={() => handleView(doc.documentId)}
                    onDelete={() => handleDelete(doc.documentId)}
                    onDownload={() => handleDownload(doc)}
                  />
                ))}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div
                  className="flex items-center justify-between pt-4 mt-4 border-t shrink-0"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span
                    className="text-xs tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => fetchHistory(pagination.page - 1)}
                    >
                      <ChevronLeft size={14} />
                      Prev
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => fetchHistory(pagination.page + 1)}
                    >
                      Next
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Document viewer panel */}
        {(selectedDoc || viewLoading) && (
          <div
            className="view-card w-[380px] shrink-0 flex flex-col rounded-2xl overflow-hidden"
            style={{ boxShadow: "var(--shadow-panel)" }}
          >
            <div
              className="flex items-center justify-between px-4 py-3 border-b shrink-0"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                {selectedDoc && <DocTypeIcon type={selectedDoc.documentType} size="xs" />}
                <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  Document Preview
                </span>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="p-1.5 rounded-lg transition-colors text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                aria-label="Close preview"
              >
                <X size={15} />
              </button>
            </div>

            {viewLoading ? (
              <div className="flex-1 flex items-center justify-center py-12">
                <div
                  className="w-6 h-6 rounded-full border-2 border-t-transparent spin"
                  style={{ borderColor: "var(--accent)" }}
                />
              </div>
            ) : selectedDoc ? (
              <>
                <div
                  className="px-4 py-3 shrink-0"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                    {selectedDoc.title}
                  </p>
                  <p
                    className="text-[11px] mt-0.5 tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {selectedDoc.wordCount} words · {timeAgo(selectedDoc.createdAt)}
                  </p>
                </div>
                <div
                  className="flex-1 overflow-y-auto p-4"
                  style={{ background: "var(--surface-base)" }}
                >
                  <div
                    className="doc-paper p-5 text-xs whitespace-pre-wrap"
                    style={{ lineHeight: 1.75 }}
                  >
                    {selectedDoc.content}
                  </div>
                </div>
                <div
                  className="p-3.5 shrink-0"
                  style={{ borderTop: "1px solid var(--border-subtle)" }}
                >
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => handleDownload(selectedDoc as HistoryItem)}
                  >
                    <Download size={13} />
                    Download DOCX
                  </Button>
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryRow({
  doc,
  isSelected,
  isDeleting,
  onView,
  onDelete,
  onDownload,
}: {
  doc: HistoryItem;
  isSelected: boolean;
  isDeleting: boolean;
  onView: () => void;
  onDelete: () => void;
  onDownload: () => void;
}) {
  const cfg = DOC_TYPE_MAP[doc.documentType];

  return (
    <div
      onClick={onView}
      className="view-card-interactive group flex items-center gap-3.5 px-4 py-3.5 rounded-2xl cursor-pointer"
      style={{
        background: isSelected ? "var(--surface-raised)" : "var(--surface-card)",
        borderColor: isSelected ? "var(--accent)" : undefined,
      }}
    >
      <DocTypeIcon type={doc.documentType} size="sm" />

      <div className="flex-1 min-w-0">
        <p
          className="text-sm font-semibold truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {doc.title}
        </p>
        <p
          className="text-xs mt-0.5 tabular-nums truncate"
          style={{ color: "var(--text-muted)" }}
        >
          <span style={{ color: "var(--text-accent)" }} className="font-medium">
            {cfg?.shortLabel ?? doc.documentType}
          </span>
          {" · "}
          {doc.wordCount} words · {timeAgo(doc.createdAt)}
        </p>
      </div>

      {/* Actions — visible on hover or when selected */}
      <div
        className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <ActionIcon label="View" onClick={onView}>
          <Eye size={14} />
        </ActionIcon>
        <ActionIcon label="Download DOCX" onClick={onDownload}>
          <Download size={14} />
        </ActionIcon>
        <ActionIcon label="Delete" onClick={onDelete} danger>
          {isDeleting ? (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent spin" />
          ) : (
            <Trash2 size={14} />
          )}
        </ActionIcon>
      </div>
    </div>
  );
}

function ActionIcon({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      title={label}
      onClick={onClick}
      className={
        danger
          ? "w-8 h-8 flex items-center justify-center rounded-lg transition-colors text-[var(--error)] hover:bg-[var(--error-dim)] cursor-pointer"
          : "w-8 h-8 flex items-center justify-center rounded-lg transition-colors text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      }
    >
      {children}
    </button>
  );
}

function EmptyHistory({ hasFilter }: { hasFilter: boolean }) {
  return (
    <div className="view-card flex flex-col items-center justify-center py-16 rounded-2xl text-center">
      <div className="mb-3">
        <DocTypeIcon size="lg" />
      </div>
      <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
        {hasFilter ? "No documents match this filter" : "No documents yet"}
      </p>
      <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
        {hasFilter
          ? "Try removing the filter or search term"
          : "Generate a document to see it here"}
      </p>
    </div>
  );
}
