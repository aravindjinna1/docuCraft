"use client";

import { useRef, useState } from "react";
import { Upload, FileText, Trash2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
}

interface FileManagerProps {
  files: UploadedFile[];
  onUpload: (file: File) => void;
  onDelete: (fileId: string) => void;
  uploadProgress?: boolean;
  disabled?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileManager({
  files,
  onUpload,
  onDelete,
  uploadProgress = false,
  disabled = false,
}: FileManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(file);
      e.target.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !disabled) {
      onUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  return (
    <aside
      className="flex flex-col h-full shrink-0 border-l"
      style={{
        width: 260,
        background: "var(--surface-card)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3.5 py-3 shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <span
          className="text-[11px] font-bold uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          Uploaded Files
        </span>
        <span
          className="text-[11px] font-semibold tabular-nums"
          style={{ color: "var(--text-secondary)" }}
        >
          {files.length} file{files.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Upload Area */}
      <div className="px-3 py-3 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt"
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn(
            "group w-full flex flex-col items-center justify-center gap-1.5 rounded-xl px-4 py-5 transition-all duration-150 border-2 border-dashed cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
            dragOver
              ? "border-[var(--accent)] bg-[var(--surface-active)]"
              : "border-[var(--border-default)] hover:border-[var(--border-emphasis)] hover:bg-[var(--surface-raised)]"
          )}
          style={{
            background: dragOver ? "var(--surface-active)" : "var(--surface-base)",
          }}
        >
          {uploadProgress ? (
            <div className="flex flex-col items-center gap-2">
              <div className="icon-frame-emerald w-9 h-9 rounded-xl flex items-center justify-center">
                <div className="w-4 h-4 rounded-full border-2 border-[var(--accent)] border-t-transparent spin" />
              </div>
              <span className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Uploading…
              </span>
            </div>
          ) : (
            <>
              <div className="icon-frame-emerald w-9 h-9 rounded-xl flex items-center justify-center mb-0.5">
                <Upload size={16} style={{ color: "var(--accent)" }} />
              </div>
              <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                Upload Document
              </span>
              <span className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                PDF, DOCX, TXT
              </span>
            </>
          )}
        </button>
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-2 space-y-1.5">
        {files.length === 0 ? (
          <div className="text-center py-8">
            <div className="icon-frame-emerald w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5">
              <FileText size={17} style={{ color: "var(--accent)" }} />
            </div>
            <p className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              No files uploaded
            </p>
            <p className="text-[11px] mt-1" style={{ color: "var(--text-muted)" }}>
              Upload a document to start chatting
            </p>
          </div>
        ) : (
          files.map((file) => (
            <div
              key={file.id}
              className="group flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-transparent transition-all duration-150 hover:bg-[var(--surface-raised)] hover:border-[var(--border-subtle)]"
            >
              <div className="icon-frame-emerald w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                <FileText size={13} style={{ color: "var(--accent)" }} />
              </div>

              <div className="flex-1 min-w-0">
                <p
                  className="text-xs font-semibold truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  {file.name}
                </p>
                <p
                  className="text-[10.5px] mt-0.5 tabular-nums"
                  style={{ color: "var(--text-muted)" }}
                >
                  {formatFileSize(file.size)}
                </p>
              </div>

              <button
                onClick={() => onDelete(file.id)}
                className="shrink-0 w-6 h-6 flex items-center justify-center rounded-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[var(--error-dim)] cursor-pointer"
                style={{ color: "var(--error)" }}
                title="Delete file"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Bottom info */}
      {files.length > 0 && (
        <div
          className="shrink-0 px-3 py-2.5"
          style={{
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <p
            className="text-[10.5px] text-center flex items-center justify-center gap-1"
            style={{ color: "var(--text-muted)" }}
          >
            <AlertCircle size={11} />
            Files indexed for your session
          </p>
        </div>
      )}
    </aside>
  );
}
