import mongoose from "mongoose";
import connectDB from "../db";
import { ChatSession } from "../models";

function deriveTitle(content: string) {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (!normalized) return "New chat";
  return normalized.length > 60 ? `${normalized.slice(0, 57)}...` : normalized;
}

export async function appendChatExchange({
  userId,
  chatSessionId,
  userContent,
  assistantContent,
  actions,
}: {
  userId: string;
  chatSessionId?: string;
  userContent: string;
  assistantContent: string;
  actions: string[];
}) {
  await connectDB();

  const now = new Date();
  const userMessage = {
    role: "user" as const,
    content: userContent,
    createdAt: now,
  };
  const assistantMessage = {
    role: "assistant" as const,
    content: assistantContent,
    actions: actions.length > 0 ? actions : undefined,
    createdAt: new Date(),
  };

  if (chatSessionId && mongoose.isValidObjectId(chatSessionId)) {
    const updated = await ChatSession.findOneAndUpdate(
      { _id: chatSessionId, userId },
      {
        $push: {
          messages: {
            $each: [userMessage, assistantMessage],
            $slice: -200,
          },
        },
      },
      { returnDocument: "after", projection: { title: 1 } }
    ).lean();

    if (updated) {
      return { id: String(updated._id), title: updated.title };
    }
  }

  const created = await ChatSession.create({
    userId,
    title: deriveTitle(userContent),
    messages: [userMessage, assistantMessage],
  });

  return { id: String(created._id), title: created.title };
}
