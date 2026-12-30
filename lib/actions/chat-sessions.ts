"use server";

import mongoose from "mongoose";
import connectDB from "../db";
import { getSession } from "../auth/auth";
import { ChatSession } from "../models";
import type {
  ChatSessionDetail,
  ChatSessionSummary,
} from "../chat-types";

async function getCurrentUserId() {
  const session = await getSession();
  return session?.user?.id ?? null;
}

export async function listChatSessions(): Promise<ChatSessionSummary[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  await connectDB();

  const sessions = await ChatSession.aggregate<{
    _id: mongoose.Types.ObjectId;
    title: string;
    updatedAt: Date;
  }>([
    { $match: { userId } },
    { $sort: { updatedAt: -1 } },
    { $limit: 50 },
    { $project: { title: 1, updatedAt: 1 } },
  ]);

  return sessions.map((session) => ({
    id: String(session._id),
    title: session.title,
    updatedAt: new Date(session.updatedAt).toISOString(),
  }));
}

export async function getChatSession(
  id: string
): Promise<ChatSessionDetail | null> {
  const userId = await getCurrentUserId();
  if (!userId || !mongoose.isValidObjectId(id)) return null;

  await connectDB();

  const session = await ChatSession.findOne({ _id: id, userId }).lean();
  if (!session) return null;

  const messages = (session.messages ?? []) as Array<{
    role: "user" | "assistant";
    content: string;
    actions?: string[];
  }>;

  return {
    id: String(session._id),
    title: session.title,
    messages: messages.map((message) => ({
      role: message.role,
      content: message.content,
      ...(message.actions && message.actions.length > 0
        ? { actions: [...message.actions] }
        : {}),
    })),
  };
}

export async function deleteChatSession(id: string) {
  const userId = await getCurrentUserId();
  if (!userId) return { error: "Unauthorized" };
  if (!mongoose.isValidObjectId(id)) return { error: "Chat not found" };

  await connectDB();

  const deleted = await ChatSession.findOneAndDelete({ _id: id, userId }).lean();
  if (!deleted) return { error: "Chat not found" };

  return { success: true as const };
}
