"use client";

import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { Send, Square } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  isStreaming?: boolean;
  onStopStreaming?: () => void;
}

export function ChatInput({
  onSend,
  disabled = false,
  isStreaming = false,
  onStopStreaming,
}: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    }
  }, [input]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || disabled || isStreaming) return;
    onSend(trimmed);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = Boolean(input.trim()) && !disabled;

  return (
    <div
      className="flex items-end gap-2.5 p-3.5"
      style={{
        background: "var(--surface-card)",
        borderTop: "1px solid var(--border-subtle)",
      }}
    >
      <div className="flex-1 relative">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything about your uploaded documents…"
          rows={1}
          disabled={disabled}
          className="form-input w-full resize-none rounded-xl px-4 py-2.5 text-sm pr-4"
          style={{
            minHeight: 42,
            maxHeight: 160,
          }}
        />
      </div>

      {isStreaming ? (
        <button
          onClick={onStopStreaming}
          className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0 transition-all duration-150 cursor-pointer"
          style={{
            background: "var(--error-dim)",
            color: "var(--error)",
            border: "1px solid rgba(220,38,38,0.22)",
          }}
          title="Stop generating"
        >
          <Square size={14} />
        </button>
      ) : (
        <button
          onClick={handleSend}
          disabled={!canSend}
          className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0 transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed hover:-translate-y-0.5 cursor-pointer"
          style={{
            background: canSend
              ? "linear-gradient(135deg, #10B981 0%, #059669 100%)"
              : "var(--surface-raised)",
            color: canSend ? "#FFFFFF" : "var(--text-muted)",
            border: canSend ? "1px solid transparent" : "1px solid var(--border-subtle)",
            boxShadow: canSend ? "0 2px 8px rgba(5, 150, 105, 0.25)" : "none",
          }}
          title="Send message"
        >
          <Send size={15} />
        </button>
      )}
    </div>
  );
}
