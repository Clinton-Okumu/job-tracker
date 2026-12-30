import connectDB from "../db";
import { Board, Column, JobApplication } from "../models";
import {
  clampIndex,
  ORDER_GAP,
  pickJobApplicationUpdates,
  slugify,
} from "../ordering";
import { parseDateInput } from "../date-utils";

export interface JobApplicationData {
  company: string;
  position: string;
  location?: string;
  notes?: string;
  salary?: string;
  jobUrl?: string;
  appliedDate?: string;
  columnId: string;
  boardId: string;
  tags?: string[];
  description?: string;
}

export interface JobApplicationUpdates {
  company?: string;
  position?: string;
  location?: string;
  notes?: string;
  salary?: string;
  jobUrl?: string;
  appliedDate?: string | null;
  columnId?: string;
  order?: number;
  tags?: string[];
  description?: string;
}

async function applyColumnOrder(orderedIds: string[]) {
  if (orderedIds.length === 0) return;

  await JobApplication.bulkWrite(
    orderedIds.map((jobId, index) => ({
      updateOne: {
        filter: { _id: jobId },
        update: { $set: { order: index * ORDER_GAP } },
      },
    }))
  );
}

export async function createJobApplicationForUser(
  userId: string,
  data: JobApplicationData,
  opts?: { verifiedBoardId?: string; columnName?: string }
) {
  await connectDB();

  const {
    company,
    position,
    location,
    notes,
    salary,
    jobUrl,
    columnId,
    boardId,
    tags,
    description,
  } = data;
  const appliedDate = parseDateInput(data.appliedDate);

  if (!company || !position || !columnId || !boardId) {
    return { error: "Missing required fields" };
  }

  if (data.appliedDate?.trim() && !appliedDate) {
    return { error: "Invalid applied date" };
  }

  const useVerified =
    opts?.verifiedBoardId === boardId && opts.columnName !== undefined;

  const [board, column] = useVerified
    ? [
        { _id: boardId },
        { _id: columnId, name: opts!.columnName! },
      ]
    : await Promise.all([
        Board.findOne({ _id: boardId, userId }).select("_id").lean(),
        Column.findOne({ _id: columnId, boardId }).select("name").lean(),
      ]);

  if (!board) {
    return { error: "Board not found" };
  }

  if (!column) {
    return { error: "Column not found" };
  }

  const lastJob = await JobApplication.findOne({ columnId })
    .sort({ order: -1, _id: -1 })
    .select("order")
    .lean();

  const lastOrder = lastJob ? lastJob.order : -ORDER_GAP;

  const jobApplication = await JobApplication.create({
    company,
    position,
    location,
    notes,
    salary,
    jobUrl,
    ...(appliedDate ? { appliedDate } : {}),
    columnId,
    boardId,
    userId,
    tags: tags || [],
    description,
    status: slugify(column.name),
    order: lastOrder + ORDER_GAP,
  });

  await Column.findByIdAndUpdate(columnId, {
    $push: { jobApplications: jobApplication._id },
  });

  return { data: JSON.parse(JSON.stringify(jobApplication)) };
}

/**
 * Session-free core mutation for updating/moving a job application. Callers
 * are responsible for authenticating the user and invalidating the board tag.
 */
export async function updateJobApplicationForUser(
  userId: string,
  id: string,
  updates: JobApplicationUpdates
) {
  await connectDB();

  const jobApplication = await JobApplication.findById(id)
    .select("userId columnId boardId")
    .lean();

  if (!jobApplication) {
    return { error: "Job application not found" };
  }

  if (jobApplication.userId !== userId) {
    return { error: "Unauthorized" };
  }

  const safeFields: Record<string, unknown> = {
    ...pickJobApplicationUpdates(updates as Record<string, unknown>),
  };

  if (typeof safeFields.appliedDate === "string") {
    const rawDate = safeFields.appliedDate.trim();
    if (!rawDate) {
      safeFields.appliedDate = null;
    } else {
      const parsedDate = parseDateInput(rawDate);
      if (!parsedDate) return { error: "Invalid applied date" };
      safeFields.appliedDate = parsedDate;
    }
  }

  const currentColumnId = jobApplication.columnId.toString();
  const requestedColumnId = updates.columnId?.toString();
  const isChangingColumn = Boolean(
    requestedColumnId && requestedColumnId !== currentColumnId
  );
  const hasOrder = updates.order !== undefined && updates.order !== null;

  if (isChangingColumn || hasOrder) {
    if (hasOrder && typeof updates.order !== "number") {
      return { error: "Invalid order" };
    }

    const targetColumnId = isChangingColumn
      ? requestedColumnId!
      : currentColumnId;

    const targetColumn = await Column.findOne({
      _id: targetColumnId,
      boardId: jobApplication.boardId,
    })
      .select("name")
      .lean();

    if (!targetColumn) {
      return { error: "Column not found" };
    }

    const targetJobs = await JobApplication.find({
      columnId: targetColumnId,
      _id: { $ne: id },
    })
      .sort({ order: 1, _id: 1 })
      .select("order")
      .lean();

    const insertIndex = hasOrder
      ? clampIndex(updates.order!, targetJobs.length)
      : targetJobs.length;

    // Fractional ordering: only the moved job gets a new order value between
    // its new neighbors. Fall back to a full-column rewrite only when the
    // gap between neighbors is exhausted.
    let newOrder: number | null = null;
    if (targetJobs.length === 0) {
      newOrder = ORDER_GAP;
    } else if (insertIndex === 0) {
      newOrder = targetJobs[0].order - ORDER_GAP;
    } else if (insertIndex >= targetJobs.length) {
      newOrder = targetJobs[targetJobs.length - 1].order + ORDER_GAP;
    } else {
      const prevOrder = targetJobs[insertIndex - 1].order;
      const nextOrder = targetJobs[insertIndex].order;
      if (nextOrder - prevOrder >= 2) {
        newOrder = (prevOrder + nextOrder) / 2;
      }
    }

    const moveFields: Record<string, unknown> = {
      ...safeFields,
      ...(isChangingColumn
        ? {
            columnId: targetColumnId,
            status: slugify(targetColumn.name),
          }
        : {}),
    };

    let updated;
    if (newOrder !== null) {
      updated = await JobApplication.findByIdAndUpdate(
        id,
        { ...moveFields, order: newOrder },
        { returnDocument: "after" }
      ).lean();
    } else {
      const orderedIds = targetJobs.map((job) => job._id.toString());
      orderedIds.splice(insertIndex, 0, id);
      updated = await JobApplication.findByIdAndUpdate(
        id,
        { ...moveFields, order: insertIndex * ORDER_GAP },
        { returnDocument: "after" }
      ).lean();
      await applyColumnOrder(orderedIds);
    }

    if (!updated) {
      return { error: "Job application not found" };
    }

    if (isChangingColumn) {
      await Promise.all([
        Column.findByIdAndUpdate(currentColumnId, {
          $pull: { jobApplications: id },
        }),
        Column.findByIdAndUpdate(targetColumnId, {
          $push: { jobApplications: id },
        }),
      ]);
    }

    return { data: JSON.parse(JSON.stringify(updated)) };
  }

  const updated = await JobApplication.findByIdAndUpdate(id, safeFields, {
    new: true,
  }).lean();

  if (!updated) {
    return { error: "Job application not found" };
  }

  return { data: JSON.parse(JSON.stringify(updated)) };
}

export async function deleteJobApplicationForUser(
  userId: string,
  id: string,
  opts?: { columnId?: string }
) {
  await connectDB();

  let columnId = opts?.columnId;

  if (!columnId) {
    const jobApplication = await JobApplication.findById(id)
      .select("userId columnId")
      .lean();

    if (!jobApplication) {
      return { error: "Job application not found" };
    }

    if (jobApplication.userId !== userId) {
      return { error: "Unauthorized" };
    }

    columnId = jobApplication.columnId.toString();
  }

  await Promise.all([
    Column.findByIdAndUpdate(columnId, {
      $pull: { jobApplications: id },
    }),
    JobApplication.deleteOne({ _id: id, userId }),
  ]);

  return { success: true };
}

export async function renameColumnForUser(
  userId: string,
  columnId: string,
  name: string,
  opts?: { verifiedBoardId?: string }
) {
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName) {
    return { error: "Column name is required" };
  }

  if (trimmedName.length > 60) {
    return { error: "Column name must be 60 characters or fewer" };
  }

  await connectDB();

  const column = await Column.findById(columnId).select("boardId").lean();

  if (!column) {
    return { error: "Column not found" };
  }

  const escapedName = trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const [board, duplicate] = await Promise.all([
    opts?.verifiedBoardId === column.boardId.toString()
      ? Promise.resolve({ _id: column.boardId })
      : Board.findOne({ _id: column.boardId, userId }).select("_id").lean(),
    Column.exists({
      _id: { $ne: column._id },
      boardId: column.boardId,
      name: { $regex: `^${escapedName}$`, $options: "i" },
    }),
  ]);

  if (!board) {
    return { error: "Board not found" };
  }

  if (duplicate) {
    return { error: "A column with that name already exists" };
  }

  await Promise.all([
    Column.updateOne({ _id: column._id }, { $set: { name: trimmedName } }),
    JobApplication.updateMany(
      { columnId: column._id },
      { $set: { status: slugify(trimmedName) } }
    ),
  ]);

  return { data: { _id: column._id.toString(), name: trimmedName } };
}

export async function clearColumnForUser(userId: string, columnId: string) {
  await connectDB();

  const column = await Column.findById(columnId).select("boardId").lean();

  if (!column) {
    return { error: "Column not found" };
  }

  const board = await Board.findOne({
    _id: column.boardId,
    userId,
  })
    .select("_id")
    .lean();

  if (!board) {
    return { error: "Board not found" };
  }

  const [result] = await Promise.all([
    JobApplication.deleteMany({
      columnId: column._id,
      boardId: board._id,
      userId,
    }),
    Column.updateOne({ _id: column._id }, { $set: { jobApplications: [] } }),
  ]);

  return { success: true, deletedCount: result.deletedCount ?? 0 };
}

export async function deleteColumnForUser(userId: string, columnId: string) {
  await connectDB();

  const column = await Column.findById(columnId)
    .select("boardId jobApplications")
    .lean();

  if (!column) {
    return { error: "Column not found" };
  }

  const board = await Board.findOne({
    _id: column.boardId,
    userId,
  })
    .select("columns")
    .lean();

  if (!board) {
    return { error: "Board not found" };
  }

  if (board.columns.length <= 1) {
    return { error: "Cannot delete the last column" };
  }

  const jobCount = await JobApplication.countDocuments({
    columnId: column._id,
  });

  if (jobCount > 0 || column.jobApplications.length > 0) {
    return {
      error: "Move or delete all job applications in this column first",
    };
  }

  await Promise.all([
    Board.findByIdAndUpdate(board._id, {
      $pull: { columns: column._id },
    }),
    Column.deleteOne({ _id: column._id }),
  ]);

  return { success: true };
}
