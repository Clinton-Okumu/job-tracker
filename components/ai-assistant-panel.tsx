"use client";

import { memo, useEffect, useRef, type Ref } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CheckCircle2,
  History,
  House,
  Loader2,
  Maximize2,
  MessageCircle,
  Plus,
  SendHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  useAIAssistant,
  type AssistantChatMessage,
} from "./ai-assistant";

const CHAT_DATE_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatChatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return CHAT_DATE_FORMATTER.format(date);
}

/**
 * Renders assistant Markdown (lists, tables, code, links) as styled elements.
 * react-markdown builds React elements from the Markdown AST and drops raw
 * HTML by default, so model output can never inject markup into the page.
 */
const MarkdownMessage = memo(function MarkdownMessage({
  content,
}: {
  content: string;
}) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (
          <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>
        ),
        h1: ({ children }) => (
          <h3 className="mb-1 mt-3 text-base font-semibold first:mt-0">
            {children}
          </h3>
        ),
        h2: ({ children }) => (
          <h4 className="mb-1 mt-3 text-[15px] font-semibold first:mt-0">
            {children}
          </h4>
        ),
        h3: ({ children }) => (
          <h5 className="mb-1 mt-2.5 text-sm font-semibold first:mt-0">
            {children}
          </h5>
        ),
        h4: ({ children }) => (
          <h6 className="mb-1 mt-2 text-sm font-semibold first:mt-0">
            {children}
          </h6>
        ),
        ul: ({ children }) => (
          <ul className="my-1.5 list-disc space-y-1 pl-5">{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className="my-1.5 list-decimal space-y-1 pl-5">{children}</ol>
        ),
        li: ({ children }) => <li className="my-0.5">{children}</li>,
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-medium underline underline-offset-2 hover:opacity-80"
          >
            {children}
          </a>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold">{children}</strong>
        ),
        blockquote: ({ children }) => (
          <blockquote className="my-2 border-l-2 border-current/30 pl-3 opacity-90">
            {children}
          </blockquote>
        ),
        code: ({ className, children }) => {
          const isFenced = Boolean(className) || String(children).includes("\n");
          if (isFenced) {
            return <code className={className}>{children}</code>;
          }
          return (
            <code className="rounded-md bg-slate-900/10 px-1.5 py-0.5 font-mono text-[0.85em]">
              {children}
            </code>
          );
        },
        pre: ({ children }) => (
          <pre className="my-2 overflow-x-auto rounded-xl bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">
            {children}
          </pre>
        ),
        table: ({ children }) => (
          <div className="my-2 overflow-x-auto">
            <table className="w-full border-collapse text-xs">{children}</table>
          </div>
        ),
        th: ({ children }) => (
          <th className="border border-current/20 px-2 py-1 text-left font-semibold">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="border border-current/20 px-2 py-1">{children}</td>
        ),
        hr: () => <hr className="my-3 border-current/20" />,
        img: ({ src, alt }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={alt ?? ""}
            loading="lazy"
            className="my-2 max-w-full rounded-lg"
          />
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
});

export function ChatMessageList({
  messages,
  loading,
  className,
  streamText = "",
  toolStatus = null,
}: {
  messages: AssistantChatMessage[];
  loading: boolean;
  className?: string;
  streamText?: string;
  toolStatus?: string | null;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading, streamText, toolStatus]);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-live="polite"
      aria-label="Conversation"
      onScroll={(e) => {
        const el = e.currentTarget;
        stickToBottomRef.current =
          el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      }}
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
              "max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[80%]",
              message.role === "user"
                ? "whitespace-pre-wrap rounded-br-sm bg-primary text-white shadow-sm shadow-primary/15"
                : message.isError
                  ? "rounded-bl-sm border border-destructive/25 bg-destructive/10 text-destructive"
                  : "rounded-bl-sm border border-border/70 bg-slate-50 text-foreground"
            )}
          >
            {message.role === "user" ? (
              message.content
            ) : (
              <MarkdownMessage content={message.content} />
            )}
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

      {streamText ? (
        <div className="flex flex-col items-start">
          <div className="max-w-[88%] break-words rounded-2xl rounded-bl-sm border border-border/70 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed text-foreground sm:max-w-[80%]">
            <MarkdownMessage content={streamText} />
            <span aria-hidden="true" className="animate-pulse text-primary">
              ▍
            </span>
          </div>
        </div>
      ) : toolStatus && loading ? (
        <div className="flex items-start">
          <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border/70 bg-slate-50 px-3.5 py-2.5 text-sm text-muted-foreground">
            <Loader2
              aria-hidden="true"
              className="h-4 w-4 animate-spin text-primary"
            />
            {toolStatus}
          </div>
        </div>
      ) : (
        loading && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border/70 bg-slate-50 px-3.5 py-2.5 text-sm text-muted-foreground">
              <Loader2
                aria-hidden="true"
                className="h-4 w-4 animate-spin text-primary"
              />
              Thinking...
            </div>
          </div>
        )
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
    stopGeneration,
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
          {loading ? (
            <button
              type="button"
              onClick={stopGeneration}
              aria-label="Stop generating"
              title="Stop generating"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90 sm:h-9 sm:w-9"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm shadow-primary/20 transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
            >
              <SendHorizontal className="h-4 w-4" />
            </button>
          )}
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


export function AiAssistantPanelBody() {
  const {
    historyOpen,
    setHistoryOpen,
    messages,
    resetConversation,
    closeChat,
    quickPrompts,
    sendMessage,
    loading,
    streamText,
    toolStatus,
  } = useAIAssistant();

  return (
    <>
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
                    streamText={streamText}
                    toolStatus={toolStatus}
                    className="min-h-0 flex-1 px-3.5 py-4"
                  />
                )}
              </div>

              {/* Composer */}
              <ChatComposer
                className="border-t border-border/70 px-3 pb-3 pt-2.5"
                autoFocus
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
    </>
  );
}
