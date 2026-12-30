"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  CheckCircle2,
  ChevronDown,
  History,
  House,
  Loader2,
  Maximize2,
  MessageCircle,
  Plus,
  SendHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "./ui/toast";
import { cn } from "@/lib/utils";
import {
  deleteChatSession,
  getChatSession,
  listChatSessions,
} from "@/lib/actions/chat-sessions";
import type { ChatSessionSummary } from "@/lib/chat-types";

export interface AssistantSelectedJob {
  id: string;
  label: string;
}

export interface AssistantChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  actions?: string[];
  isError?: boolean;
}

export interface AssistantQuickPrompt {
  label: string;
  prompt: string;
}

interface OpenChatOptions {
  jobId?: string;
  jobLabel?: string;
  prompt?: string;
}

interface AssistantContextValue {
  openChat: (options?: OpenChatOptions) => void;
  closeChat: () => void;
  isOpen: boolean;
  messages: AssistantChatMessage[];
  loading: boolean;
  input: string;
  setInput: (value: string) => void;
  selectedJob: AssistantSelectedJob | null;
  setSelectedJob: (job: AssistantSelectedJob | null) => void;
  sendMessage: (textOverride?: string) => Promise<void>;
  resetConversation: () => void;
  quickPrompts: AssistantQuickPrompt[];
  chatSessionId: string | null;
  sessions: ChatSessionSummary[];
  sessionsLoading: boolean;
  historyLoading: boolean;
  historyOpen: boolean;
  setHistoryOpen: (open: boolean) => void;
  refreshSessions: () => Promise<void>;
  selectSession: (id: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
}

const AIAssistantContext = createContext<AssistantContextValue | null>(null);

function createChatSessionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatChatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function useAIAssistant() {
  const context = useContext(AIAssistantContext);

  if (!context) {
    throw new Error(
      "useAIAssistant must be used within an AIAssistantProvider"
    );
  }

  return context;
}

function buildQuickPrompts(
  selectedJob: AssistantSelectedJob | null
): AssistantQuickPrompt[] {
  const base: AssistantQuickPrompt[] = [
    {
      label: "Summarize my pipeline",
      prompt:
        "Summarize my job application pipeline and highlight what needs attention.",
    },
    {
      label: "Help me add a new job",
      prompt:
        "I want to add a new job application. Ask me for the details you need (company, position, column, etc.), then add it to my board.",
    },
    {
      label: "What should I follow up on?",
      prompt:
        "Which applications should I follow up on next, and why? Keep it short.",
    },
  ];

  if (!selectedJob) return base;

  return [
    {
      label: `Ask about ${selectedJob.label}`,
      prompt: `Tell me about the ${selectedJob.label} role. What strengths should I highlight and what should I prepare for interviews?`,
    },
    {
      label: "Suggest next steps for this job",
      prompt: `What should my next steps be for the ${selectedJob.label} role?`,
    },
    {
      label: "Move this job to Interviewing",
      prompt: `Move ${selectedJob.label} to the Interviewing column.`,
    },
  ];
}

export function ChatMessageList({
  messages,
  loading,
  className,
}: {
  messages: AssistantChatMessage[];
  loading: boolean;
  className?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-live="polite"
      aria-label="Conversation"
      className={cn(
        "space-y-3 overflow-y-auto overscroll-contain custom-scrollbar",
        className
      )}
    >
      {messages.map((message) => (
        <div
          key={message.id}
          className={cn(
            "flex flex-col",
            message.role === "user" ? "items-end" : "items-start"
          )}
        >
          <div
            className={cn(
              "max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[80%]",
              message.role === "user"
                ? "rounded-br-sm bg-primary text-white shadow-sm shadow-primary/15"
                : message.isError
                  ? "rounded-bl-sm border border-destructive/25 bg-destructive/10 text-destructive"
                  : "rounded-bl-sm border border-border/70 bg-slate-50 text-foreground"
            )}
          >
            {message.content}
          </div>
          {message.actions && message.actions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {message.actions.map((action, index) => (
                <span
                  key={index}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {action}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}

      {loading && (
        <div className="flex items-start">
          <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border/70 bg-slate-50 px-3.5 py-2.5 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Thinking...
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatComposer({
  className,
  textareaRef,
  autoFocus,
}: {
  className?: string;
  textareaRef?: Ref<HTMLTextAreaElement>;
  autoFocus?: boolean;
}) {
  const {
    input,
    setInput,
    loading,
    selectedJob,
    setSelectedJob,
    sendMessage,
  } = useAIAssistant();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!loading && input.trim()) {
        void sendMessage();
      }
    }
  }

  return (
    <div className={cn("space-y-2 bg-white", className)}>
      {selectedJob && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-[11px] text-foreground">
          <span className="min-w-0 truncate">
            Asking about: <strong>{selectedJob.label}</strong>
          </span>
          <button
            type="button"
            onClick={() => setSelectedJob(null)}
            aria-label="Clear selected job"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary sm:h-7 sm:w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border/80 bg-slate-50/60 p-2 shadow-xs transition-all focus-within:border-primary/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/15"
      >
        <div className="flex items-end gap-1.5">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedJob
                ? "Ask about this role, or say 'move this to Interviewing'..."
                : "Ask about your jobs, or tell me to add, edit, or move one..."
            }
            aria-label="Message Job Tracker AI"
            autoFocus={autoFocus}
            className="max-h-28 min-h-10 w-full flex-1 resize-none bg-transparent px-2 py-2 text-base leading-5 text-foreground outline-none placeholder:text-muted-foreground/80 sm:min-h-9 sm:text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SendHorizontal className="h-4 w-4" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ChatHistoryList({ className }: { className?: string }) {
  const {
    sessions,
    sessionsLoading,
    historyLoading,
    loading,
    chatSessionId,
    selectSession,
    deleteSession,
    resetConversation,
  } = useAIAssistant();

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-y-auto overscroll-contain p-3 custom-scrollbar",
        className
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold text-foreground">Recent chats</h2>
        <button
          type="button"
          onClick={resetConversation}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border/80 bg-white px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <Plus className="h-3.5 w-3.5" />
          New chat
        </button>
      </div>

      {sessionsLoading && sessions.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading chats...
        </div>
      ) : sessions.length === 0 ? (
        <p className="px-1 py-6 text-center text-xs leading-relaxed text-muted-foreground">
          No past chats yet. Start a conversation and it will appear here.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {sessions.map((session) => (
            <li
              key={session.id}
              className={cn(
                "flex items-center gap-1 rounded-xl border bg-white pr-1 transition-colors",
                session.id === chatSessionId
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/70"
              )}
            >
              <button
                type="button"
                disabled={historyLoading || loading}
                onClick={() => void selectSession(session.id)}
                className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left disabled:opacity-60"
              >
                <span className="w-full truncate text-xs font-medium text-foreground">
                  {session.title}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {formatChatDate(session.updatedAt)}
                </span>
              </button>
              <button
                type="button"
                disabled={historyLoading || loading}
                onClick={() => void deleteSession(session.id)}
                aria-label={`Delete chat: ${session.title}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AIAssistantProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedJob, setSelectedJob] =
    useState<AssistantSelectedJob | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const openCodeSessionIdRef = useRef<string | null>(null);

  const nextId = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const showWidget = pathname.startsWith("/dashboard");

  const refreshSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const list = await listChatSessions();
      setSessions(list);
    } catch (err) {
      console.error("Failed to load chat sessions:", err);
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/assistant")
    ) {
      const timer = window.setTimeout(() => {
        void refreshSessions();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [pathname, refreshSessions]);

  function openChat(options?: OpenChatOptions) {
    if (options?.jobId) {
      setSelectedJob({
        id: options.jobId,
        label: options.jobLabel || "Selected job",
      });
    }
    if (options?.prompt) {
      setInput(options.prompt);
    }
    setHistoryOpen(false);
    setOpen(true);
  }

  function closeChat() {
    setOpen(false);
  }

  useEffect(() => {
    if (open && showWidget) {
      wasOpenRef.current = true;
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }

    if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open, showWidget]);

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMessage: AssistantChatMessage = {
      id: ++nextId.current,
      role: "user",
      content: text,
    };
    const nextMessages = [...messages, userMessage];
    const openCodeSessionId =
      openCodeSessionIdRef.current ??
      (openCodeSessionIdRef.current = createChatSessionId());

    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({
            role,
            content,
          })),
          selectedJobId: selectedJob?.id,
          openCodeSessionId,
          chatSessionId: chatSessionId ?? undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMessage =
          typeof data.error === "string"
            ? data.error
            : `Request failed (${response.status})`;
        setMessages((prev) => [
          ...prev,
          {
            id: ++nextId.current,
            role: "assistant",
            content: errorMessage,
            isError: true,
          },
        ]);
        toast(errorMessage, { variant: "error" });
        return;
      }

      const reply =
        typeof data.reply === "string" && data.reply.trim()
          ? data.reply.trim()
          : "Done.";

      const actions = Array.isArray(data.actions)
        ? data.actions
            .map((action: { summary?: unknown }) =>
              typeof action?.summary === "string" ? action.summary : null
            )
            .filter((summary: string | null): summary is string =>
              Boolean(summary)
            )
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: ++nextId.current,
          role: "assistant",
          content: reply,
          actions,
        },
      ]);

      if (typeof data.chatSessionId === "string") {
        const savedId = data.chatSessionId;
        const title =
          typeof data.chatTitle === "string" && data.chatTitle.trim()
            ? data.chatTitle.trim()
            : text.slice(0, 60);
        setChatSessionId(savedId);
        setSessions((prev) => [
          {
            id: savedId,
            title,
            updatedAt: new Date().toISOString(),
          },
          ...prev.filter((session) => session.id !== savedId),
        ]);
      }

      if (data.mutated) {
        actions.forEach((summary: string) => {
          toast(summary, { variant: "success" });
        });
        router.refresh();
      }
    } catch (err) {
      console.error("AI assistant request failed:", err);
      const errorMessage =
        "Couldn't reach the assistant. Check your connection and try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: ++nextId.current,
          role: "assistant",
          content: errorMessage,
          isError: true,
        },
      ]);
      toast(errorMessage, { variant: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function selectSession(id: string) {
    if (historyLoading || loading) return;
    setHistoryLoading(true);

    try {
      const session = await getChatSession(id);
      if (!session) {
        toast("That chat could not be found.", { variant: "error" });
        return;
      }

      setChatSessionId(session.id);
      openCodeSessionIdRef.current = null;
      setMessages(
        session.messages.map((message, index) => ({
          id: index + 1,
          role: message.role,
          content: message.content,
          actions: message.actions,
          isError: message.isError,
        }))
      );
      nextId.current = session.messages.length;
      setSelectedJob(null);
      setInput("");
      setHistoryOpen(false);
      setOpen(true);
    } catch (err) {
      console.error("Failed to load chat session:", err);
      toast("Failed to load that chat. Please try again.", {
        variant: "error",
      });
    } finally {
      setHistoryLoading(false);
    }
  }

  async function deleteSession(id: string) {
    if (historyLoading || loading) return;
    setHistoryLoading(true);

    try {
      const result = await deleteChatSession(id);
      if (!("success" in result)) {
        toast(result.error, { variant: "error" });
        return;
      }

      setSessions((prev) => prev.filter((session) => session.id !== id));

      if (chatSessionId === id) {
        setMessages([]);
        setInput("");
        setSelectedJob(null);
        setChatSessionId(null);
        openCodeSessionIdRef.current = null;
        nextId.current = 0;
        setHistoryOpen(false);
      }

      toast("Chat deleted", { variant: "success" });
    } catch (err) {
      console.error("Failed to delete chat session:", err);
      toast("Failed to delete that chat. Please try again.", {
        variant: "error",
      });
    } finally {
      setHistoryLoading(false);
    }
  }

  function resetConversation() {
    setMessages([]);
    setInput("");
    setSelectedJob(null);
    setChatSessionId(null);
    openCodeSessionIdRef.current = null;
    nextId.current = 0;
    setHistoryOpen(false);
    inputRef.current?.focus();
  }

  const quickPrompts = buildQuickPrompts(selectedJob);

  const contextValue: AssistantContextValue = {
    openChat,
    closeChat,
    isOpen: open,
    messages,
    loading,
    input,
    setInput,
    selectedJob,
    setSelectedJob,
    sendMessage,
    resetConversation,
    quickPrompts,
    chatSessionId,
    sessions,
    sessionsLoading,
    historyLoading,
    historyOpen,
    setHistoryOpen,
    refreshSessions,
    selectSession,
    deleteSession,
  };

  return (
    <AIAssistantContext.Provider value={contextValue}>
      {children}

      {showWidget && open && (
        <div
          id="ai-assistant-panel"
          role="dialog"
          aria-label="Job Tracker AI assistant"
          className="ai-assistant-panel fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] right-[calc(1rem+env(safe-area-inset-right,0px))] z-[60] flex h-[min(38rem,calc(100dvh-8rem))] w-[calc(100dvw-2rem-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px))] max-w-[32rem] flex-col overflow-hidden rounded-[28px] border border-border/80 bg-white text-foreground shadow-2xl shadow-black/10 sm:right-[calc(1.5rem+env(safe-area-inset-right,0px))]"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-gradient-to-r from-rose-50/90 via-white to-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                Job Tracker AI
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setHistoryOpen(!historyOpen)}
                aria-label={historyOpen ? "Back to chat" : "Chat history"}
                aria-pressed={historyOpen}
                title={historyOpen ? "Back to chat" : "Chat history"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {historyOpen ? (
                  <MessageCircle className="h-4 w-4" />
                ) : (
                  <History className="h-4 w-4" />
                )}
              </button>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetConversation}
                  aria-label="Start a new conversation"
                  title="New chat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
              <Link
                href="/assistant"
                onClick={closeChat}
                aria-label="Open full-page assistant"
                title="Open full-page assistant"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Maximize2 className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={closeChat}
                aria-label="Close AI assistant"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {historyOpen ? (
            <ChatHistoryList className="min-h-0 flex-1 bg-white px-3 py-4" />
          ) : (
            <>
              {/* Main area */}
              <div className="flex min-h-0 flex-1 flex-col bg-white">
                {messages.length === 0 && !loading ? (
                  <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain bg-gradient-to-b from-rose-50/50 via-white to-white px-4 py-6 text-center custom-scrollbar sm:px-5 sm:py-7">
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary">
                      <Sparkles className="h-3 w-3" />
                      Job Tracker AI
                    </div>
                    <h2 className="text-xl font-bold tracking-tight text-foreground">
                      Welcome to{" "}
                      <span className="text-primary">Job Tracker AI</span>
                    </h2>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                      Chat about any job on your board, or tell me to add, edit,
                      move, or delete applications and manage columns.
                    </p>

                    <div className="mt-5 w-full rounded-2xl border border-border/70 bg-white p-4 text-left shadow-xs">
                      <h3 className="text-sm font-semibold text-foreground">
                        Try asking
                      </h3>
                      <div className="mt-2.5 space-y-1.5">
                        {quickPrompts.map((prompt) => (
                          <button
                            key={prompt.label}
                            type="button"
                            onClick={() => void sendMessage(prompt.prompt)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-white px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
                          >
                            <span>{prompt.label}</span>
                            <SendHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <ChatMessageList
                    messages={messages}
                    loading={loading}
                    className="min-h-0 flex-1 px-3.5 py-4"
                  />
                )}
              </div>

              {/* Composer */}
              <ChatComposer
                className="border-t border-border/70 px-3 pb-3 pt-2.5"
                textareaRef={inputRef}
              />

              {/* Footer nav, matching the reference layout in the app theme */}
              <div className="flex items-center justify-around border-t border-border/70 bg-white px-4 py-2">
                <button
                  type="button"
                  onClick={closeChat}
                  aria-label="Close assistant and view board"
                  className="inline-flex h-9 w-14 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <House className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-current="page"
                  aria-label="AI chat"
                  className="inline-flex h-9 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary"
                >
                  <MessageCircle className="h-5 w-5" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {showWidget && (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            setOpen(!open);
          }}
          aria-label={open ? "Close AI assistant" : "Open AI assistant"}
          aria-expanded={open}
          aria-controls="ai-assistant-panel"
          className="ai-assistant-trigger fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-[calc(1.25rem+env(safe-area-inset-right))] z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-xl shadow-primary/30 ring-1 ring-white/40 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6"
        >
          {open ? (
            <ChevronDown className="h-6 w-6" />
          ) : (
            <MessageCircle className="h-6 w-6" />
          )}
        </button>
      )}
    </AIAssistantContext.Provider>
  );
}
