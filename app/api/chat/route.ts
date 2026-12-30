import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth/auth";
import { boardTag } from "@/lib/cache-tags";
import {
  isAiConfigured,
  runAssistant,
  type AssistantMessage,
} from "@/lib/ai/assistant";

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
    sessionId?: unknown;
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

  const sessionId =
    typeof payload.sessionId === "string" &&
    /^[a-zA-Z0-9_-]{8,64}$/.test(payload.sessionId)
      ? payload.sessionId
      : undefined;

  try {
    const result = await runAssistant({
      userId: session.user.id,
      messages,
      selectedJobId,
      sessionId,
    });

    if (result.mutated) {
      revalidateTag(boardTag(session.user.id), { expire: 0 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("AI assistant request failed:", err);
    const message =
      err instanceof Error
        ? err.message
        : "The AI assistant failed to respond. Please try again.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
