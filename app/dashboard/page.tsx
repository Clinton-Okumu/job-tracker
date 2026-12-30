import { getSession } from "@/lib/auth/auth";
import { boardTag } from "@/lib/cache-tags";
import connectDB from "@/lib/db";
import { Board } from "@/lib/models";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import KanbanBoard from "@/components/kanban-board";
import { Suspense } from "react";
import { LoadingScreen } from "@/components/ui/spinner";

async function getBoard(userId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(boardTag(userId));

  await connectDB();

  let boardDoc = await Board.findOne({
    userId: userId,
    name: "Job Hunt",
  }).populate({
    path: "columns",
    populate: {
      path: "jobApplications",
    },
  });

  if (!boardDoc) {
    const { initializeUserBoard } = await import("@/lib/init-user-board");
    await initializeUserBoard(userId);
    boardDoc = await Board.findOne({
      userId: userId,
      name: "Job Hunt",
    }).populate({
      path: "columns",
      populate: {
        path: "jobApplications",
      },
    });
  }

  if (!boardDoc) return null;

  const board = JSON.parse(JSON.stringify(boardDoc));
  return board;
}

async function DashboardPage() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  const board = await getBoard(session.user.id);

  if (!board) {
    return (
      <LoadingScreen label="Setting up your board..." />
    );
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-white to-white">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col p-3 sm:p-6 lg:p-8">
        <KanbanBoard board={board} userName={session.user.name} />
      </div>
    </div>
  );
}

export default async function Dashboard() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading your board..." />}>
      <DashboardPage />
    </Suspense>
  );
}
