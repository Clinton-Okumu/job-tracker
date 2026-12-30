"use server";

import { revalidateTag, updateTag } from "next/cache";
import { getSession } from "../auth/auth";
import { boardTag } from "../cache-tags";
import {
  clearColumnForUser,
  createJobApplicationForUser,
  deleteColumnForUser,
  deleteJobApplicationForUser,
  renameColumnForUser,
  updateJobApplicationForUser,
  type JobApplicationData,
  type JobApplicationUpdates,
} from "../services/job-applications";

export async function createJobApplication(data: JobApplicationData) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await createJobApplicationForUser(session.user.id, data);

  if (!("error" in result)) {
    updateTag(boardTag(session.user.id));
  }

  return result;
}

export async function updateJobApplication(
  id: string,
  updates: JobApplicationUpdates
) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await updateJobApplicationForUser(
    session.user.id,
    id,
    updates
  );

  if (!("error" in result)) {
    // Pure moves (drag/menu) are applied optimistically on the client, so
    // mark the board stale without forcing an immediate full re-render.
    // Full edits still use updateTag so the client sees the saved result.
    const keys = Object.keys(updates).filter(
      (key) => updates[key as keyof typeof updates] !== undefined
    );
    const isMoveOnly = keys.every(
      (key) => key === "columnId" || key === "order"
    );
    if (isMoveOnly) {
      revalidateTag(boardTag(session.user.id), "max");
    } else {
      updateTag(boardTag(session.user.id));
    }
  }

  return result;
}

export async function deleteJobApplication(id: string) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await deleteJobApplicationForUser(session.user.id, id);

  if (!("error" in result)) {
    updateTag(boardTag(session.user.id));
  }

  return result;
}

export async function deleteColumn(columnId: string) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await deleteColumnForUser(session.user.id, columnId);

  if (!("error" in result)) {
    updateTag(boardTag(session.user.id));
  }

  return result;
}

export async function renameColumn(columnId: string, name: string) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await renameColumnForUser(session.user.id, columnId, name);

  if (!("error" in result)) {
    updateTag(boardTag(session.user.id));
  }

  return result;
}

export async function clearColumn(columnId: string) {
  const session = await getSession();

  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  const result = await clearColumnForUser(session.user.id, columnId);

  if (!("error" in result)) {
    updateTag(boardTag(session.user.id));
  }

  return result;
}
