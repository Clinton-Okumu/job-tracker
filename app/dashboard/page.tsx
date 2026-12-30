import { getSession } from "@/lib/auth/auth";
import { boardTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { Board, Column, JobApplication } from "@/lib/models";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import KanbanBoard from "@/components/kanban-board";
import { Suspense } from "react";
import { BoardSkeleton, LoadingScreen } from "@/components/ui/spinner";

/** Lean board read: two queries, grouped in JS. Safe to call inside "use cache". */
async function fetchBoardLean(userId: string) {
  await connectDB();

  const board = await Board.findOne({ userId, name: "Job Hunt" })
    .select("_id name")
    .lean();

  if (!board) return null;

  const [columns, jobs] = await Promise.all([
    Column.find({ boardId: board._id })
      .sort({ order: 1, _id: 1 })
      .select("_id name order")
      .lean(),
    JobApplication.find({ boardId: board._id })
      .sort({ columnId: 1, order: 1, _id: 1 })
      .lean(),
  ]);

  const jobsByColumn = new Map<string, typeof jobs>();
  for (const job of jobs) {
    const key = job.columnId.toString();
    const list = jobsByColumn.get(key);
    if (list) list.push(job);
    else jobsByColumn.set(key, [job]);
  }

  return {
    _id: board._id.toString(),
    name: board.name,
    columns: columns.map((column) => ({
      _id: column._id.toString(),
      name: column.name,
      order: column.order,
      jobApplications: (jobsByColumn.get(column._id.toString()) ?? []).map(
        (job) => ({
          ...job,
          _id: job._id.toString(),
          columnId: job.columnId.toString(),
          boardId: job.boardId.toString(),
          appliedDate: job.appliedDate
            ? job.appliedDate.toISOString()
            : undefined,
          createdAt: job.createdAt?.toISOString(),
          updatedAt: job.updatedAt?.toISOString(),
        })
      ),
    })),
  };
}

async function getBoard(userId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(boardTag(userId));

  return fetchBoardLean(userId);
}

async function DashboardPage() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  let board = await getBoard(session.user.id);

  if (!board) {
    // Seed outside the cached read (legacy accounts predating signup hooks).
    const { initializeUserBoard } = await import("@/lib/init-user-board");
    await initializeUserBoard(session.user.id);
    revalidateTag(boardTag(session.user.id), { expire: 0 });
    board = await fetchBoardLean(session.user.id);
  }

  if (!board) {
    return <LoadingScreen label="Setting up your board..." />;
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-white to-white">
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col p-3 focus:outline-none sm:p-6 lg:p-8"
      >
        <KanbanBoard board={board} userName={session.user.name} />
      </main>
    </div>
  );
}

export default async function Dashboard() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <DashboardPage />
    </Suspense>
  );
}
