"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { ChevronDown, Loader2, MessageCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "./ui/toast";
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

interface AssistantStateValue {
  isOpen: boolean;
  messages: AssistantChatMessage[];
  loading: boolean;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  selectedJob: AssistantSelectedJob | null;
  setSelectedJob: Dispatch<SetStateAction<AssistantSelectedJob | null>>;
  quickPrompts: AssistantQuickPrompt[];
  chatSessionId: string | null;
  sessions: ChatSessionSummary[];
  sessionsLoading: boolean;
  historyLoading: boolean;
  historyOpen: boolean;
  streamText: string;
  toolStatus: string | null;
}

interface AssistantActionsValue {
  openChat: (options?: OpenChatOptions) => void;
  closeChat: () => void;
  sendMessage: (textOverride?: string) => Promise<void>;
  resetConversation: () => void;
  setHistoryOpen: Dispatch<SetStateAction<boolean>>;
  stopGeneration: () => void;
  refreshSessions: () => Promise<void>;
  selectSession: (id: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
}

export type AssistantContextValue = AssistantStateValue &
  AssistantActionsValue;

const AssistantStateContext =
  createContext<AssistantStateValue | null>(null);
const AssistantActionsContext =
  createContext<AssistantActionsValue | null>(null);

const AiAssistantPanelBody = dynamic(
  () =>
    import("./ai-assistant-panel").then((module) => module.AiAssistantPanelBody),
  { ssr: false }
);

function createChatSessionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useAIAssistant(): AssistantContextValue {
  const state = useContext(AssistantStateContext);
  const actions = useContext(AssistantActionsContext);

  if (!state || !actions) {
    throw new Error(
      "useAIAssistant must be used within an AIAssistantProvider"
    );
  }

  return { ...state, ...actions };
}

/** Actions-only hook: stable identity, so board cards/navbar don't re-render on chat typing. */
export function useAssistantActions(): AssistantActionsValue {
  const actions = useContext(AssistantActionsContext);

  if (!actions) {
    throw new Error(
      "useAssistantActions must be used within an AIAssistantProvider"
    );
  }

  return actions;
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

export function AIAssistantProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedJob, setSelectedJob] =
    useState<AssistantSelectedJob | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const openCodeSessionIdRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const nextId = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const showWidget = pathname.startsWith("/dashboard");

  // Latest-value refs so action callbacks stay stable across renders.
  const messagesRef = useRef(messages);
  const inputTextRef = useRef(input);
  const loadingRef = useRef(loading);
  const selectedJobRef = useRef(selectedJob);
  const chatSessionIdRef = useRef(chatSessionId);
  const historyLoadingRef = useRef(historyLoading);
  useEffect(() => {
    messagesRef.current = messages;
    inputTextRef.current = input;
    loadingRef.current = loading;
    selectedJobRef.current = selectedJob;
    chatSessionIdRef.current = chatSessionId;
    historyLoadingRef.current = historyLoading;
  }, [messages, input, loading, selectedJob, chatSessionId, historyLoading]);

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

  // Load chat history lazily: on the full assistant page (sidebar) or the
  // first time the floating widget/history is opened on the dashboard.
  const sessionsFetchedForRef = useRef<string | null>(null);
  useEffect(() => {
    const onAssistantPage = pathname.startsWith("/assistant");
    if (!onAssistantPage && !open && !historyOpen) return;

    const surfaceKey = onAssistantPage ? "assistant" : "widget";
    if (sessionsFetchedForRef.current === surfaceKey) return;
    sessionsFetchedForRef.current = surfaceKey;

    const timer = window.setTimeout(() => {
      void refreshSessions();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [historyOpen, open, pathname, refreshSessions]);

  const openChat = useCallback((options?: OpenChatOptions) => {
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
  }, []);

  const closeChat = useCallback(() => {
    setOpen(false);
  }, []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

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

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const text = (textOverride ?? inputTextRef.current).trim();
      if (!text || loadingRef.current) return;

      const userMessage: AssistantChatMessage = {
        id: ++nextId.current,
        role: "user",
        content: text,
      };
      const nextMessages = [...messagesRef.current, userMessage];
      const openCodeSessionId =
        openCodeSessionIdRef.current ??
        (openCodeSessionIdRef.current = createChatSessionId());

      const controller = new AbortController();
      abortRef.current = controller;

      setMessages(nextMessages);
      setInput("");
      setStreamText("");
      setToolStatus(null);
      loadingRef.current = true;
      setLoading(true);

      let streamedText = "";

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextMessages.map(({ role, content }) => ({
              role,
              content,
            })),
            selectedJobId: selectedJobRef.current?.id,
            openCodeSessionId,
            chatSessionId: chatSessionIdRef.current ?? undefined,
            stream: true,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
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

        let data: {
          reply?: unknown;
          actions?: unknown;
          mutated?: unknown;
          chatSessionId?: unknown;
          chatTitle?: unknown;
        } | null = null;

        if (response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let streamError: string | null = null;

          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let newlineIndex: number;
            while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
              const line = buffer.slice(0, newlineIndex).trim();
              buffer = buffer.slice(newlineIndex + 1);
              if (!line) continue;
              let event: {
                type?: string;
                delta?: string;
                label?: string;
                message?: string;
                reply?: unknown;
                actions?: unknown;
                mutated?: unknown;
                chatSessionId?: unknown;
                chatTitle?: unknown;
              };
              try {
                event = JSON.parse(line);
              } catch {
                continue;
              }
              if (event.type === "delta" && typeof event.delta === "string") {
                streamedText += event.delta;
                setStreamText(streamedText);
                setToolStatus(null);
              } else if (event.type === "tool_start") {
                streamedText = "";
                setStreamText("");
                setToolStatus(
                  typeof event.label === "string" ? event.label : "Working…"
                );
              } else if (event.type === "tool_end") {
                setToolStatus(null);
              } else if (event.type === "error") {
                streamError =
                  typeof event.message === "string"
                    ? event.message
                    : "The AI assistant failed to respond. Please try again.";
              } else if (event.type === "done") {
                data = event;
              }
            }
          }

          if (streamError) {
            throw new Error(streamError);
          }
        } else {
          data = await response.json().catch(() => null);
        }

        setStreamText("");
        setToolStatus(null);

        if (!data) {
          throw new Error("The AI provider returned an empty response.");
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
          setChatSessionId(savedId);
          setSessions((prev) => {
            const existing = prev.find((session) => session.id === savedId);
            const title =
              typeof data.chatTitle === "string" && data.chatTitle.trim()
                ? data.chatTitle.trim()
                : existing?.title ?? text.slice(0, 60);
            return [
              {
                id: savedId,
                title,
                updatedAt: new Date().toISOString(),
              },
              ...prev.filter((session) => session.id !== savedId),
            ];
          });
        }

        if (data.mutated) {
          actions.forEach((summary: string) => {
            toast(summary, { variant: "success" });
          });
          router.refresh();
        }
      } catch (err) {
        setStreamText("");
        setToolStatus(null);

        if (err instanceof Error && err.name === "AbortError") {
          if (streamedText.trim()) {
            setMessages((prev) => [
              ...prev,
              {
                id: ++nextId.current,
                role: "assistant",
                content: streamedText,
              },
            ]);
          }
          return;
        }

        console.error("AI assistant request failed:", err);
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Couldn't reach the assistant. Check your connection and try again.";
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
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setStreamText("");
        setToolStatus(null);
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [router, toast]
  );

  const selectSession = useCallback(
    async (id: string) => {
    if (historyLoadingRef.current || loadingRef.current) return;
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
    },
    [toast]
  );

  const deleteSession = useCallback(
    async (id: string) => {
    if (historyLoadingRef.current || loadingRef.current) return;
    setHistoryLoading(true);

    try {
      const result = await deleteChatSession(id);
      if (!("success" in result)) {
        toast(result.error, { variant: "error" });
        return;
      }

      setSessions((prev) => prev.filter((session) => session.id !== id));

      if (chatSessionIdRef.current === id) {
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
    },
    [toast]
  );

  const resetConversation = useCallback(() => {
    setMessages([]);
    setInput("");
    setSelectedJob(null);
    setChatSessionId(null);
    openCodeSessionIdRef.current = null;
    nextId.current = 0;
    setHistoryOpen(false);
    inputRef.current?.focus();
  }, []);

  const quickPrompts = useMemo(
    () => buildQuickPrompts(selectedJob),
    [selectedJob]
  );

  const actionsValue = useMemo<AssistantActionsValue>(
    () => ({
      openChat,
      closeChat,
      sendMessage,
      resetConversation,
      setHistoryOpen,
      stopGeneration,
      refreshSessions,
      selectSession,
      deleteSession,
    }),
    [
      openChat,
      closeChat,
      sendMessage,
      resetConversation,
      stopGeneration,
      refreshSessions,
      selectSession,
      deleteSession,
    ]
  );

  const stateValue = useMemo<AssistantStateValue>(
    () => ({
      isOpen: open,
      messages,
      loading,
      input,
      setInput,
      selectedJob,
      setSelectedJob,
      quickPrompts,
      chatSessionId,
      sessions,
      sessionsLoading,
      historyLoading,
      historyOpen,
      streamText,
      toolStatus,
    }),
    [
      open,
      messages,
      loading,
      input,
      selectedJob,
      quickPrompts,
      chatSessionId,
      sessions,
      sessionsLoading,
      historyLoading,
      historyOpen,
      streamText,
      toolStatus,
    ]
  );

  return (
    <AssistantActionsContext.Provider value={actionsValue}>
      <AssistantStateContext.Provider value={stateValue}>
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
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center">
                <Loader2
                  aria-hidden="true"
                  className="h-6 w-6 animate-spin text-primary"
                />
              </div>
            }
          >
            <AiAssistantPanelBody />
          </Suspense>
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
      </AssistantStateContext.Provider>
    </AssistantActionsContext.Provider>
  );
}
