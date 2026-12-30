import { NextResponse, after } from "next/server";
import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth/auth";
import { boardTag } from "@/lib/cache-tags";
import {
  isAiConfigured,
  runAssistant,
  runAssistantStream,
  type AssistantMessage,
} from "@/lib/ai/assistant";
import { appendChatExchange } from "@/lib/services/chat-sessions";

export const maxDuration = 60;

const MAX_HISTORY = 20;
const MAX_CONTENT_LENGTH = 4000;

export async function POST(request: Request) {
  const session = await getSession();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        error:
          "AI assistant isn't configured yet. Add OPENCODE_API_KEY to your .env.local file and restart the server.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as {
    messages?: unknown;
    selectedJobId?: unknown;
    openCodeSessionId?: unknown;
    chatSessionId?: unknown;
    stream?: unknown;
  };

  if (!Array.isArray(payload.messages)) {
    return NextResponse.json(
      { error: "messages must be an array" },
      { status: 400 }
    );
  }

  const messages: AssistantMessage[] = payload.messages
    .slice(-MAX_HISTORY)
    .filter((item): item is { role: "user" | "assistant"; content: string } => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as { role?: unknown; content?: unknown };
      return (
        (candidate.role === "user" || candidate.role === "assistant") &&
        typeof candidate.content === "string"
      );
    })
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, MAX_CONTENT_LENGTH),
    }))
    .filter((item) => item.content.length > 0);

  if (
    messages.length === 0 ||
    messages[messages.length - 1].role !== "user"
  ) {
    return NextResponse.json(
      { error: "The last message must be from the user" },
      { status: 400 }
    );
  }

  const selectedJobId =
    typeof payload.selectedJobId === "string" &&
    /^[a-f\d]{24}$/i.test(payload.selectedJobId)
      ? payload.selectedJobId
      : undefined;

  const openCodeSessionId =
    typeof payload.openCodeSessionId === "string" &&
    /^[a-zA-Z0-9_-]{8,64}$/.test(payload.openCodeSessionId)
      ? payload.openCodeSessionId
      : undefined;

  const chatSessionId =
    typeof payload.chatSessionId === "string" &&
    /^[a-f\d]{24}$/i.test(payload.chatSessionId)
      ? payload.chatSessionId
      : undefined;

  if (payload.stream === true) {
    const encoder = new TextEncoder();
    const userMessage = messages[messages.length - 1];
    const chatStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: unknown) => {
          try {
            controller.enqueue(
              encoder.encode(`${JSON.stringify(event)}\n`)
            );
          } catch {
            // Client disconnected; nothing to do.
          }
        };

        try {
          let finalResult: {
            reply: string;
            actions: Array<{ tool: string; summary: string }>;
            mutated: boolean;
          } | null = null;

          for await (const event of runAssistantStream({
            userId: session.user.id,
            messages,
            selectedJobId,
            sessionId: openCodeSessionId,
            signal: request.signal,
          })) {
            if (event.type === "done") {
              finalResult = event;
            } else {
              send(event);
            }
          }

          if (!finalResult) {
            throw new Error("The AI provider returned an empty response.");
          }

          if (finalResult.mutated) {
            revalidateTag(boardTag(session.user.id), { expire: 0 });
          }

          let savedSession: { id: string; title: string } | null = null;
          try {
            savedSession = await appendChatExchange({
              userId: session.user.id,
              chatSessionId,
              userContent: userMessage.content,
              assistantContent: finalResult.reply,
              actions: finalResult.actions.map((action) => action.summary),
            });
          } catch (err) {
            console.error("Failed to persist chat session:", err);
          }

          send({
            type: "done",
            reply: finalResult.reply,
            actions: finalResult.actions,
            mutated: finalResult.mutated,
            chatSessionId: savedSession?.id ?? chatSessionId ?? null,
            chatTitle: savedSession?.title ?? null,
          });
        } catch (err) {
          if (!(err instanceof Error && err.name === "AbortError")) {
            console.error("AI assistant stream failed:", err);
            send({
              type: "error",
              message:
                err instanceof Error
                  ? err.message
                  : "The AI assistant failed to respond. Please try again.",
            });
          }
        } finally {
          try {
            controller.close();
          } catch {
            // Already closed.
          }
        }
      },
    });

    return new Response(chatStream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }

  try {
    const result = await runAssistant({
      userId: session.user.id,
      messages,
      selectedJobId,
      sessionId: openCodeSessionId,
    });

    if (result.mutated) {
      revalidateTag(boardTag(session.user.id), { expire: 0 });
    }

    const userMessage = messages[messages.length - 1];
    const persistExchange = () =>
      appendChatExchange({
        userId: session.user.id,
        chatSessionId,
        userContent: userMessage.content,
        assistantContent: result.reply,
        actions: result.actions.map((action) => action.summary),
      }).catch((err) => {
        console.error("Failed to persist chat session:", err);
        return null;
      });

    if (chatSessionId) {
      // Existing sessions: persist after the response so saving doesn't add
      // latency on top of the model calls. The client already knows the id.
      after(persistExchange);
      return NextResponse.json({
        ...result,
        chatSessionId,
        chatTitle: null,
      });
    }

    const savedSession = await persistExchange();

    return NextResponse.json({
      ...result,
      chatSessionId: savedSession?.id ?? null,
      chatTitle: savedSession?.title ?? null,
    });
  } catch (err) {
    console.error("AI assistant request failed:", err);
    const message =
      err instanceof Error
        ? err.message
        : "The AI assistant failed to respond. Please try again.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
