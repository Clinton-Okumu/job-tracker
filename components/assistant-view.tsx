"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Columns3,
  MessageCircle,
  Plus,
  SendHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { useAIAssistant } from "./ai-assistant";
import {
  ChatComposer,
  ChatHistoryList,
  ChatMessageList,
} from "./ai-assistant-panel";

export default function AssistantView({ userName }: { userName?: string }) {
  const {
    messages,
    loading,
    selectedJob,
    setSelectedJob,
    sendMessage,
    resetConversation,
    quickPrompts,
    streamText,
    toolStatus,
  } = useAIAssistant();

  const hasConversation = messages.length > 0 || loading;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-[calc(100dvh-4rem)] bg-gradient-to-b from-slate-50 via-white to-white focus:outline-none"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Page header */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Job Hunt
            </div>
            <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              AI Assistant
              {userName ? (
                <span className="ml-2 text-base font-medium text-muted-foreground sm:text-lg">
                  for {userName}
                </span>
              ) : null}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Ask about any role, or tell me to add, edit, move, or delete
              applications and manage your columns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasConversation && (
              <Button
                variant="outline"
                size="sm"
                onClick={resetConversation}
                className="h-10 rounded-xl bg-white sm:h-9"
              >
                <Plus className="h-4 w-4" />
                New chat
              </Button>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-10 rounded-xl bg-white sm:h-9"
            >
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4" />
                Back to board
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="order-2 space-y-4 lg:order-1">
            <ChatHistoryList className="max-h-[22rem] rounded-2xl border border-border/70 bg-white p-4 shadow-xs" />

            {selectedJob && (
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Current job context
                    </p>
                    <p className="mt-1 truncate text-sm font-medium text-foreground">
                      {selectedJob.label}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      The assistant will use this role when you say &ldquo;this
                      job&rdquo;.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedJob(null)}
                    aria-label="Clear selected job"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary sm:h-7 sm:w-7"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {hasConversation && (
              <div className="rounded-2xl border border-border/70 bg-white p-4 shadow-xs">
                <h2 className="text-sm font-semibold text-foreground">
                  Quick prompts
                </h2>
                <div className="mt-3 space-y-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt.label}
                      type="button"
                      disabled={loading}
                      onClick={() => void sendMessage(prompt.prompt)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-white px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span>{prompt.label}</span>
                      <SendHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-border/70 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-semibold text-foreground">
                What I can do
              </h2>
              <ul className="mt-3 space-y-3 text-xs leading-relaxed text-muted-foreground">
                <li className="flex gap-2">
                  <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">
                      Chat about a role
                    </strong>{" "}
                    — prep questions, fit, follow-ups, and notes.
                  </span>
                </li>
                <li className="flex gap-2">
                  <SendHorizontal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">
                      Manage applications
                    </strong>{" "}
                    — add, edit, move, or delete jobs just by asking.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Columns3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">
                      Organize columns
                    </strong>{" "}
                    — rename, clear, or delete empty columns.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <strong className="font-medium text-foreground">
                      Summarize your board
                    </strong>{" "}
                    — priorities and what needs attention.
                  </span>
                </li>
              </ul>
            </div>
          </aside>

          {/* Main chat panel */}
          <section className="order-1 flex h-[calc(100dvh-15rem)] min-h-[360px] flex-col overflow-hidden rounded-2xl border border-border/70 bg-white shadow-sm sm:h-[calc(100dvh-16rem)] sm:min-h-[420px] lg:order-2 lg:h-[calc(100dvh-14rem)] lg:min-h-[520px]">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-white px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight text-foreground">
                    Job Tracker AI
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {loading ? "Thinking..." : "Ready to help"}
                  </p>
                </div>
              </div>
              {selectedJob && (
                <span className="max-w-[45%] truncate rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary">
                  {selectedJob.label}
                </span>
              )}
            </div>

            {!hasConversation ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain bg-gradient-to-b from-rose-50/60 via-white to-white px-4 py-8 text-center custom-scrollbar sm:px-5 sm:py-10">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/25">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
                  How can I help with your job search?
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Ask about a role, get interview prep ideas, or tell me to
                  add, edit, move, or delete applications and manage columns.
                </p>

                <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt.label}
                      type="button"
                      onClick={() => void sendMessage(prompt.prompt)}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-white px-3.5 py-3 text-left text-xs font-medium text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-primary/5"
                    >
                      <span>{prompt.label}</span>
                      <SendHorizontal className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-[11px] text-muted-foreground">
                  Tip: job cards also have an &ldquo;Ask AI About This
                  Job&rdquo; action.
                </p>
              </div>
            ) : (
              <ChatMessageList
                messages={messages}
                loading={loading}
                streamText={streamText}
                toolStatus={toolStatus}
                className="min-h-0 flex-1 px-4 py-5 sm:px-6"
              />
            )}

            <ChatComposer
              className="border-t border-border/70 p-3 sm:p-4"
              autoFocus
            />
          </section>
        </div>
      </div>
    </main>
  );
}
