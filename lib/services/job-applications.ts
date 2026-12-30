import connectDB from "../db";
import { Board, Column, JobApplication } from "../models";
import {
  clampIndex,
  ORDER_GAP,
  pickJobApplicationUpdates,
  slugify,
} from "../ordering";

export interface JobApplicationData {
  company: string;
  position: string;
  location?: string;
  notes?: string;
  salary?: string;
  jobUrl?: string;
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

/** Normalize all orders in a column to multiples of ORDER_GAP. */
async function reindexColumn(columnId: string) {
  const jobs = await JobApplication.find({ columnId })
    .sort({ order: 1, _id: 1 })
    .select("_id")
    .lean();

  await applyColumnOrder(jobs.map((job) => job._id.toString()));
}

export async function createJobApplicationForUser(
  userId: string,
  data: JobApplicationData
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

  if (!company || !position || !columnId || !boardId) {
    return { error: "Missing required fields" };
  }

  const board = await Board.findOne({
    _id: boardId,
    userId,
  });

  if (!board) {
    return { error: "Board not found" };
  }

  const column = await Column.findOne({
    _id: columnId,
    boardId: boardId,
  });

  if (!column) {
    return { error: "Column not found" };
  }

  const existingJobs = await JobApplication.find({ columnId })
    .sort({ order: 1, _id: 1 })
    .select("order")
    .lean();

  const lastOrder =
    existingJobs.length > 0
      ? existingJobs[existingJobs.length - 1].order
      : -ORDER_GAP;

  const jobApplication = await JobApplication.create({
    company,
    position,
    location,
    notes,
    salary,
    jobUrl,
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

  // Normalize legacy/unit-gap orders so all columns use the same strategy.
  await reindexColumn(columnId);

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

  const jobApplication = await JobApplication.findById(id);

  if (!jobApplication) {
    return { error: "Job application not found" };
  }

  if (jobApplication.userId !== userId) {
    return { error: "Unauthorized" };
  }

  const safeFields = pickJobApplicationUpdates(
    updates as Record<string, unknown>
  );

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
    });

    if (!targetColumn) {
      return { error: "Column not found" };
    }

    const targetJobs = await JobApplication.find({
      columnId: targetColumnId,
      _id: { $ne: id },
    })
      .sort({ order: 1, _id: 1 })
      .select("_id")
      .lean();

    const insertIndex = hasOrder
      ? clampIndex(updates.order!, targetJobs.length)
      : targetJobs.length;

    const orderedIds = targetJobs.map((job) => job._id.toString());
    orderedIds.splice(insertIndex, 0, id);

    const fields = isChangingColumn
      ? {
          ...safeFields,
          columnId: targetColumnId,
          status: slugify(targetColumn.name),
        }
      : safeFields;

    const updated = await JobApplication.findByIdAndUpdate(id, fields, {
      new: true,
    });

    if (!updated) {
      return { error: "Job application not found" };
    }

    await applyColumnOrder(orderedIds);

    if (isChangingColumn) {
      await Column.findByIdAndUpdate(currentColumnId, {
        $pull: { jobApplications: id },
      });
      await Column.findByIdAndUpdate(targetColumnId, {
        $push: { jobApplications: id },
      });
      await reindexColumn(currentColumnId);
    }

    return { data: JSON.parse(JSON.stringify(updated)) };
  }

  const updated = await JobApplication.findByIdAndUpdate(id, safeFields, {
    new: true,
  });

  if (!updated) {
    return { error: "Job application not found" };
  }

  return { data: JSON.parse(JSON.stringify(updated)) };
}

export async function deleteJobApplicationForUser(
  userId: string,
  id: string
) {
  await connectDB();

  const jobApplication = await JobApplication.findById(id);

  if (!jobApplication) {
    return { error: "Job application not found" };
  }

  if (jobApplication.userId !== userId) {
    return { error: "Unauthorized" };
  }

  const columnId = jobApplication.columnId.toString();

  await Column.findByIdAndUpdate(columnId, {
    $pull: { jobApplications: id },
  });

  await JobApplication.deleteOne({ _id: id });
  await reindexColumn(columnId);

  return { success: true };
}

export async function renameColumnForUser(
  userId: string,
  columnId: string,
  name: string
) {
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName) {
    return { error: "Column name is required" };
  }

  if (trimmedName.length > 60) {
    return { error: "Column name must be 60 characters or fewer" };
  }

  await connectDB();

  const column = await Column.findById(columnId);

  if (!column) {
    return { error: "Column not found" };
  }

  const board = await Board.findOne({
    _id: column.boardId,
    userId,
  });

  if (!board) {
    return { error: "Board not found" };
  }

  const escapedName = trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const duplicate = await Column.exists({
    _id: { $ne: column._id },
    boardId: column.boardId,
    name: { $regex: `^${escapedName}$`, $options: "i" },
  });

  if (duplicate) {
    return { error: "A column with that name already exists" };
  }

  column.name = trimmedName;
  await column.save();

  await JobApplication.updateMany(
    { columnId: column._id },
    { $set: { status: slugify(trimmedName) } }
  );

  return { data: { _id: column._id.toString(), name: trimmedName } };
}

export async function clearColumnForUser(userId: string, columnId: string) {
  await connectDB();

  const column = await Column.findById(columnId);

  if (!column) {
    return { error: "Column not found" };
  }

  const board = await Board.findOne({
    _id: column.boardId,
    userId,
  });

  if (!board) {
    return { error: "Board not found" };
  }

  const result = await JobApplication.deleteMany({
    columnId: column._id,
    boardId: board._id,
    userId,
  });

  column.jobApplications = [];
  await column.save();

  return { success: true, deletedCount: result.deletedCount ?? 0 };
}

export async function deleteColumnForUser(userId: string, columnId: string) {
  await connectDB();

  const column = await Column.findById(columnId);

  if (!column) {
    return { error: "Column not found" };
  }

  const board = await Board.findOne({
    _id: column.boardId,
    userId,
  });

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

  await Board.findByIdAndUpdate(board._id, {
    $pull: { columns: column._id },
  });
  await Column.deleteOne({ _id: column._id });

  return { success: true };
}
