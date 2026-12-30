import type { Column, JobApplication } from "./models/models.types";

export const ORDER_GAP = 100;

export interface OrderedItem {
  _id: string;
  order: number;
}

export function sortByOrder<T extends OrderedItem>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) => a.order - b.order || a._id.localeCompare(b._id)
  );
}

export function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), Math.max(length, 0));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Move a job to a target column/index and return new columns with normalized
 * orders (multiples of ORDER_GAP). Pure so it can be shared by optimistic UI
 * updates and unit tests.
 */
export function applyMoveToColumns(
  columns: readonly Column[],
  jobId: string,
  targetColumnId: string,
  targetIndex: number
): Column[] {
  let movedJob: JobApplication | undefined;

  const stripped = columns.map((column) => {
    const jobs = column.jobApplications ?? [];
    const found = jobs.find((job) => job._id === jobId);
    if (found) movedJob = found;
    return {
      ...column,
      jobApplications: jobs.filter((job) => job._id !== jobId),
    };
  });

  if (!movedJob) {
    return columns.map((column) => ({
      ...column,
      jobApplications: column.jobApplications ?? [],
    }));
  }

  return stripped.map((column) => {
    if (column._id !== targetColumnId) return column;

    const sorted = sortByOrder(column.jobApplications);
    const insertAt = clampIndex(targetIndex, sorted.length);
    const updated = [...sorted];
    updated.splice(insertAt, 0, {
      ...movedJob!,
      columnId: targetColumnId,
    });

    return {
      ...column,
      jobApplications: updated.map((job, index) => ({
        ...job,
        order: index * ORDER_GAP,
      })),
    };
  });
}

const UPDATABLE_FIELDS = [
  "company",
  "position",
  "location",
  "notes",
  "salary",
  "jobUrl",
  "appliedDate",
  "tags",
  "description",
] as const;

export type JobApplicationUpdateFields = Partial<
  Pick<
    JobApplication,
    (typeof UPDATABLE_FIELDS)[number]
  >
>;

/**
 * Explicitly whitelist user-editable fields so server actions never let a
 * caller overwrite ownership fields (userId, boardId, columnId, status, ...).
 */
export function pickJobApplicationUpdates(
  input: Record<string, unknown>
): JobApplicationUpdateFields {
  const updates: Record<string, unknown> = {};

  for (const field of UPDATABLE_FIELDS) {
    const value = input[field];
    if (value === undefined) continue;

    if (field === "tags") {
      if (Array.isArray(value)) {
        updates.tags = value.filter(
          (tag): tag is string => typeof tag === "string"
        );
      }
      continue;
    }

    if (typeof value === "string") {
      updates[field] = value;
    }
  }

  return updates as JobApplicationUpdateFields;
}
