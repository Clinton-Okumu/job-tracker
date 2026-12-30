import { NextResponse, after } from "next/server";
import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth/auth";
import { boardTag } from "@/lib/cache-tags";
import {
  isAiConfigured,
  runAssistant,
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
