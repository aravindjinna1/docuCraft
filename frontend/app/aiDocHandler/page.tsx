"use client";

import { useState, useRef, useEffect } from "react";
import { BrainCircuit, AlertCircle, RefreshCw, Plus } from "lucide-react";
import { ChatSidebar, type ChatSession } from "@/components/ai-chat/ChatSidebar";
import { ChatMessage, TypingIndicator, type Message } from "@/components/ai-chat/ChatMessage";
import { ChatInput } from "@/components/ai-chat/ChatInput";
import { FileManager, type UploadedFile } from "@/components/ai-chat/FileManager";
import {
  apiAiGetSessions,
  apiAiCreateSession,
  apiAiDeleteSession,
  apiAiGetSessionMessages,
  apiAiQueryStream,
  apiAiGetFiles,
  apiAiUploadFile,
  apiAiDeleteFile,
  type AiChatSession as ApiSession,
  type AiChatMessage as ApiMessage,
  type AiUploadedFile as ApiFile,
} from "@/lib/api";
import { isApiAuthError } from "@/lib/api";
import { useAuthMe } from "@/components/auth/useAuthMe";
import { RequireAuthNotice } from "@/components/auth/RequireAuthNotice";

// ─── Helpers ───────────────────────────────────────────────────────
function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function toChatSession(api: ApiSession): ChatSession {
  return {
    id: api.sessionId,
    title: api.title,
    lastMessage: "",
    timestamp: new Date(api.createdAt).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function toMessage(api: ApiMessage): Message {
  return {
    id: api.messageId,
    role: api.role,
    content: api.content,
    timestamp: new Date(api.createdAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function toUploadedFile(api: ApiFile): UploadedFile {
  return {
    id: api.fileId,
    name: api.fileName,
    size: api.fileSize,
    type: api.mimeType,
    uploadedAt: api.createdAt,
  };
}

export default function AiDocHandlerPage() {
  const { loading: authLoading, loggedIn } = useAuthMe();
  const [authRequired, setAuthRequired] = useState(false);

  // ─── State: Sessions ────────────────────────────────────────────
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");

  // ─── State: Messages per session ─────────────────────────────────
  const [messagesBySession, setMessagesBySession] = useState<Record<string, Message[]>>({});

  // ─── State: Files ────────────────────────────────────────────────
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  // ─── State: Chat ─────────────────────────────────────────────────
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── Refs ────────────────────────────────────────────────────────
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadSessionsCalled = useRef(false);
  const streamAbortRef = useRef<AbortController | null>(null);
  const [hasFirstChunk, setHasFirstChunk] = useState(false);

  // ─── Auto-scroll to latest message ───────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesBySession, activeSessionId]);

  // ─── Get current messages ────────────────────────────────────────
  const currentMessages = messagesBySession[activeSessionId] ?? [];

  // ─── Load sessions on mount (only when authenticated) ────────────
  useEffect(() => {
    if (authLoading) return;
    if (loggedIn === false) {
      setAuthRequired(true);
      setInitialLoading(false);
      return;
    }
    if (loadSessionsCalled.current) return;
    loadSessionsCalled.current = true;

    (async () => {
      try {
        setInitialLoading(true);
        setError(null);

        const [apiSessions, apiFiles] = await Promise.all([
          apiAiGetSessions(),
          apiAiGetFiles(),
        ]);

        setUploadedFiles(apiFiles.map(toUploadedFile));
        const chatSessions = apiSessions.map(toChatSession);
        setSessions(chatSessions);

        // Auto-select first session
        if (chatSessions.length > 0) {
          const firstId = chatSessions[0].id;
          setActiveSessionId(firstId);
          try {
            const msgs = await apiAiGetSessionMessages(firstId);
            setMessagesBySession((prev) => ({
              ...prev,
              [firstId]: msgs.map(toMessage),
            }));
          } catch { /* ignore */ }
        } else {
          // Create a default session
          try {
            const newSession = await apiAiCreateSession("Getting started");
            setSessions([toChatSession(newSession)]);
            setActiveSessionId(newSession.sessionId);
          } catch { /* silent */ }
        }

        setInitialLoading(false);
      } catch (err: unknown) {
        if (isApiAuthError(err)) {
          setAuthRequired(true);
        } else {
          setError(err instanceof Error ? err.message : "Failed to load data");
        }
        setInitialLoading(false);
      }
    })();
  }, [authLoading, loggedIn]);

  // ─── Refresh session messages when switching sessions ────────────
  useEffect(() => {
    if (!activeSessionId) return;
    const hasMessages = messagesBySession[activeSessionId]?.length;
    if (!hasMessages) {
      apiAiGetSessionMessages(activeSessionId)
        .then((msgs) => {
          setMessagesBySession((prev) => ({
            ...prev,
            [activeSessionId]: msgs.map(toMessage),
          }));
        })
        .catch(() => {});
    }
  }, [activeSessionId]);

  // ─── Session handlers ────────────────────────────────────────────
  const handleNewSession = async () => {
    try {
      setError(null);
      const apiSession = await apiAiCreateSession();
      const newSession = toChatSession(apiSession);
      setSessions((prev) => [newSession, ...prev]);
      setMessagesBySession((prev) => ({
        ...prev,
        [apiSession.sessionId]: [],
      }));
      setActiveSessionId(apiSession.sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session");
    }
  };

  const handleSelectSession = async (id: string) => {
    setActiveSessionId(id);
    if (!messagesBySession[id] || messagesBySession[id].length === 0) {
      try {
        const msgs = await apiAiGetSessionMessages(id);
        setMessagesBySession((prev) => ({
          ...prev,
          [id]: msgs.map(toMessage),
        }));
      } catch { /* ignore */ }
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      setError(null);
      await apiAiDeleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      setMessagesBySession((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      if (id === activeSessionId) {
        setActiveSessionId(sessions[0]?.id ?? "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete session");
    }
  };

  // ─── File handlers ───────────────────────────────────────────────
  const handleUploadFile = async (file: File) => {
    try {
      setError(null);
      const apiFile = await apiAiUploadFile(file);
      setUploadedFiles((prev) => [...prev, toUploadedFile(apiFile)]);

      if (activeSessionId) {
        const sessionMessages = messagesBySession[activeSessionId] ?? [];
        const content = `Uploaded ${file.name} (indexed into ${apiFile.chunkCount} chunks)`;
        setMessagesBySession((prev) => ({
          ...prev,
          [activeSessionId]: [
            ...sessionMessages,
            {
              id: `upload-${apiFile.fileId}`,
              role: "assistant",
              content,
              timestamp: formatTime(new Date()),
            },
          ],
        }));
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSessionId
              ? { ...s, lastMessage: `Uploaded: ${file.name}` }
              : s
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    try {
      setError(null);
      await apiAiDeleteFile(fileId);
      setUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file");
    }
  };

  // ─── Chat handler — REAL RAG via SSE streaming API ───────────────
  const handleSendMessage = async (content: string) => {
    if (isLoading || isStreaming || !activeSessionId) return;

    const targetSessionId = activeSessionId;
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content,
      timestamp: formatTime(new Date()),
    };

    const botMsgId = `assistant-stream-${Date.now()}`;

    const sessionMessages = messagesBySession[targetSessionId] ?? [];
    setMessagesBySession((prev) => ({
      ...prev,
      [targetSessionId]: [...sessionMessages, userMsg],
    }));

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              lastMessage: content,
              title:
                s.title === "New Chat"
                  ? content.length > 40
                    ? content.slice(0, 40) + "…"
                    : content
                  : s.title,
            }
          : s
      )
    );

    const controller = new AbortController();
    streamAbortRef.current = controller;
    setHasFirstChunk(false);
    setIsLoading(true);
    setIsStreaming(true);

    let streamedText = "";

    try {
      setError(null);
      const result = await apiAiQueryStream(targetSessionId, content, {
        signal: controller.signal,
        onChunk: (delta) => {
          streamedText += delta;
          setHasFirstChunk(true);
          setMessagesBySession((prev) => {
            const list = prev[targetSessionId] ?? [];
            const exists = list.some((m) => m.id === botMsgId);
            if (!exists) {
              return {
                ...prev,
                [targetSessionId]: [
                  ...list,
                  {
                    id: botMsgId,
                    role: "assistant",
                    content: streamedText,
                    timestamp: formatTime(new Date()),
                  },
                ],
              };
            }
            return {
              ...prev,
              [targetSessionId]: list.map((m) =>
                m.id === botMsgId ? { ...m, content: streamedText } : m
              ),
            };
          });
        },
      });

      if (result?.message) {
        const finalMsg = toMessage(result.message);
        setMessagesBySession((prev) => {
          const list = prev[targetSessionId] ?? [];
          const exists = list.some((m) => m.id === botMsgId);
          return {
            ...prev,
            [targetSessionId]: exists
              ? list.map((m) => (m.id === botMsgId ? finalMsg : m))
              : [...list, finalMsg],
          };
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User stopped generation; preserve whatever streamed text arrived
      } else {
        const errorMsg: Message = {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : "Request failed"}`,
          timestamp: formatTime(new Date()),
        };
        setMessagesBySession((prev) => ({
          ...prev,
          [targetSessionId]: [...(prev[targetSessionId] ?? []), errorMsg],
        }));
      }
    } finally {
      streamAbortRef.current = null;
      setHasFirstChunk(false);
      setIsLoading(false);
      setIsStreaming(false);
    }
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setHasFirstChunk(false);
    setIsStreaming(false);
    setIsLoading(false);
  };

  // ─── Auth Gate ───────────────────────────────────────────────────
  if (!authLoading && (loggedIn === false || authRequired)) {
    return (
      <div className="max-w-md mx-auto">
        <RequireAuthNotice on message="Please login to use AI Doc Handler." />
      </div>
    );
  }

  // ─── Loading State ───────────────────────────────────────────────
  if (initialLoading || authLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-110px)]">
        <div className="view-card rounded-2xl px-8 py-7 text-center">
          <RefreshCw size={28} className="mx-auto mb-3 spin" style={{ color: "var(--accent)" }} />
          <p className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
            Loading conversations…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="view-card flex h-[calc(100vh-110px)] gap-0 rounded-2xl overflow-hidden relative fade-in"
      style={{ boxShadow: "var(--shadow-panel)" }}
    >
      {/* ─── Error Banner ───────────────────────────────────────────── */}
      {error && (
        <div
          className="absolute top-0 left-0 right-0 z-50 flex items-center gap-2 px-4 py-2.5 text-xs font-medium"
          style={{
            background: "var(--error-dim)",
            color: "var(--error)",
            borderBottom: "1px solid rgba(220,38,38,0.22)",
          }}
        >
          <AlertCircle size={13} />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="hover:opacity-70 cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* ─── Left Panel: Chat Sidebar ───────────────────────────────── */}
      <ChatSidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
      />

      {/* ─── Center Panel: Chat Conversation ────────────────────────── */}
      <div
        className="flex-1 flex flex-col min-w-0 relative"
        style={{ background: "var(--surface-base)" }}
      >
        {activeSessionId ? (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {currentMessages.length === 0 && (
                <div className="flex items-center justify-center h-full">
                  <div className="view-card rounded-2xl px-7 py-8 text-center max-w-sm">
                    <div className="icon-frame-emerald w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3.5">
                      <BrainCircuit size={26} style={{ color: "var(--accent)" }} />
                    </div>
                    <p
                      className="text-sm font-semibold mb-1"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Document Q&A Workspace
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      Upload a PDF, DOCX, or TXT file on the right, then ask questions
                      grounded in your files.
                    </p>
                  </div>
                </div>
              )}
              {currentMessages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
              {isStreaming && !hasFirstChunk && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </div>
            <ChatInput
              onSend={handleSendMessage}
              disabled={isLoading}
              isStreaming={isStreaming}
              onStopStreaming={handleStopStreaming}
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="view-card rounded-2xl px-8 py-9 text-center max-w-sm">
              <div className="icon-frame-emerald w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <BrainCircuit size={26} style={{ color: "var(--accent)" }} />
              </div>
              <h2
                className="text-base font-bold mb-1.5"
                style={{ color: "var(--text-primary)" }}
              >
                No Chat Selected
              </h2>
              <p
                className="text-xs leading-relaxed mb-5"
                style={{ color: "var(--text-secondary)" }}
              >
                Create a new chat or select one from the sidebar to ask questions
                about your uploaded documents.
              </p>
              <button
                onClick={handleNewSession}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
                style={{
                  background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                  boxShadow: "0 2px 8px rgba(5, 150, 105, 0.25)",
                }}
              >
                <Plus size={14} />
                New Chat
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Right Panel: File Manager ──────────────────────────────── */}
      <FileManager
        files={uploadedFiles}
        onUpload={handleUploadFile}
        onDelete={handleDeleteFile}
        disabled={isLoading}
      />
    </div>
  );
}
