"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { User, Bot } from "lucide-react";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayTimestamp = mounted ? message.timestamp : "";

  return (
    <div
      className={cn(
        "flex items-start gap-3 fade-in",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      {/* Avatar */}
      {isUser ? (
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 text-white"
          style={{
            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
            boxShadow: "0 2px 6px rgba(5, 150, 105, 0.2)",
          }}
        >
          <User size={14} />
        </div>
      ) : (
        <div className="icon-frame-emerald w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5">
          <Bot size={15} style={{ color: "var(--accent)" }} />
        </div>
      )}

      {/* Bubble */}
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser ? "rounded-tr-md text-white" : "view-card rounded-tl-md"
        )}
        style={
          isUser
            ? {
                background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                boxShadow: "0 4px 14px rgba(5, 150, 105, 0.22)",
              }
            : {
                background: "#FFFFFF",
                color: "var(--text-primary)",
              }
        }
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        {displayTimestamp && (
          <p
            className="text-[10px] mt-1.5 text-right tabular-nums"
            style={{
              color: isUser ? "rgba(255,255,255,0.78)" : "var(--text-muted)",
            }}
          >
            {displayTimestamp}
          </p>
        )}
      </div>
    </div>
  );
}

/** Typing indicator shown while the AI is generating a response */
export function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 fade-in">
      <div className="icon-frame-emerald w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5">
        <Bot size={15} style={{ color: "var(--accent)" }} />
      </div>
      <div className="view-card rounded-2xl rounded-tl-md px-4 py-3.5">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full pulse-dot"
            style={{ background: "var(--accent)", animationDelay: "0s" }}
          />
          <span
            className="w-2 h-2 rounded-full pulse-dot"
            style={{ background: "var(--accent)", animationDelay: "0.3s" }}
          />
          <span
            className="w-2 h-2 rounded-full pulse-dot"
            style={{ background: "var(--accent)", animationDelay: "0.6s" }}
          />
        </div>
      </div>
    </div>
  );
}
