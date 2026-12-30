"use client";

import { Board, Column, JobApplication } from "@/lib/models/models.types";
import {
  Award,
  Briefcase,
  Check,
  Calendar,
  CheckCircle2,
  Eraser,
  Loader2,
  Mic,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "./ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { useToast } from "./ui/toast";
import CreateJobApplicationDialog from "./create-job-dialog";
import JobApplicationCard from "./job-application-card";
import { useBoard } from "@/lib/hooks/useBoards";
import {
  clearColumn,
  deleteColumn,
  renameColumn,
} from "@/lib/actions/job-applications";
import { sortByOrder } from "@/lib/ordering";
import {
  closestCorners,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  memo,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
} from "react";

interface KanbanBoardProps {
  board: Board;
  userName?: string;
}

interface ColConfig {
  header: string;
  border: string;
  body: string;
  iconWrap: string;
  badge: string;
  icon: React.ReactNode;
}

const COLUMN_CONFIGS: Record<string, ColConfig> = {
  "wish list": {
    header: "bg-sky-50/80",
    border: "border-t-4 border-t-sky-400",
    body: "bg-sky-50/30",
    iconWrap: "bg-sky-100 text-sky-600",
    badge: "bg-sky-100 text-sky-700",
    icon: <Calendar className="h-4 w-4" />,
  },
  applied: {
    header: "bg-violet-50/80",
    border: "border-t-4 border-t-violet-400",
    body: "bg-violet-50/30",
    iconWrap: "bg-violet-100 text-violet-600",
    badge: "bg-violet-100 text-violet-700",
    icon: <CheckCircle2 className="h-4 w-4" />,
  },
  interviewing: {
    header: "bg-emerald-50/80",
    border: "border-t-4 border-t-emerald-400",
    body: "bg-emerald-50/30",
    iconWrap: "bg-emerald-100 text-emerald-600",
    badge: "bg-emerald-100 text-emerald-700",
    icon: <Mic className="h-4 w-4" />,
  },
  offer: {
    header: "bg-amber-50/80",
    border: "border-t-4 border-t-amber-400",
    body: "bg-amber-50/30",
    iconWrap: "bg-amber-100 text-amber-600",
    badge: "bg-amber-100 text-amber-700",
    icon: <Award className="h-4 w-4" />,
  },
  rejected: {
    header: "bg-rose-50/80",
    border: "border-t-4 border-t-rose-400",
    body: "bg-rose-50/30",
    iconWrap: "bg-rose-100 text-rose-600",
    badge: "bg-rose-100 text-rose-700",
    icon: <XCircle className="h-4 w-4" />,
  },
};

const FALLBACK_CONFIG: ColConfig = {
  header: "bg-slate-50/80",
  border: "border-t-4 border-t-slate-400",
  body: "bg-slate-50/40",
  iconWrap: "bg-slate-100 text-slate-600",
  badge: "bg-slate-100 text-slate-700",
  icon: <Calendar className="h-4 w-4" />,
};

function getColumnConfig(name: string): ColConfig {
  return COLUMN_CONFIGS[name.trim().toLowerCase()] ?? FALLBACK_CONFIG;
}

function EmptyBoardState({
  boardId,
  columns,
  onJobCreated,
}: {
  boardId: string;
  columns: Column[];
  onJobCreated?: (job: JobApplication) => void;
}) {
  return (
    <div className="flex min-h-[420px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-white/80 px-4 py-10 text-center shadow-lg shadow-slate-900/5 sm:px-6 sm:py-14">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary sm:h-14 sm:w-14">
        <Briefcase className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
        No applications yet
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        Add a role you&apos;re targeting to start tracking your search.
      </p>

      <div className="mt-6 flex items-center justify-center">
        <CreateJobApplicationDialog
          boardId={boardId}
          columns={columns}
          variant="header"
          onJobCreated={onJobCreated}
        />
      </div>

      {columns.length > 0 && (
        <div className="mt-7 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          {columns.map((column) => (
            <span
              key={column._id}
              className="rounded-full border border-border/70 bg-white px-2.5 py-1 font-medium"
            >
              {column.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function DroppableColumn({
  column,
  columnCount,
  boardId,
  sortedColumns,
  searchQuery,
  isFiltering,
  onMoveJobToColumn,
  onUpdateJobLocal,
  onDeleteJobLocal,
  onJobCreated,
  onRenameColumnLocal,
  onClearColumnLocal,
  onDeleteColumnLocal,
}: {
  column: Column;
  columnCount: number;
  boardId: string;
  sortedColumns: Column[];
  searchQuery: string;
  isFiltering: boolean;
  onMoveJobToColumn?: (
    jobId: string,
    targetColumnId: string
  ) => Promise<boolean>;
  onUpdateJobLocal?: (
    jobId: string,
    fields: Partial<JobApplication>
  ) => () => void;
  onDeleteJobLocal?: (jobId: string) => () => void;
  onJobCreated?: (job: JobApplication) => void;
  onRenameColumnLocal?: (columnId: string, name: string) => () => void;
  onClearColumnLocal?: (columnId: string) => () => void;
  onDeleteColumnLocal?: (columnId: string) => () => void;
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(column.name);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const { toast } = useToast();

  const { setNodeRef, isOver } = useDroppable({
    id: column._id,
    data: {
      type: "column",
      columnId: column._id,
    },
  });

  const allJobs = useMemo(
    () => sortByOrder(column.jobApplications ?? []),
    [column.jobApplications]
  );

  const searchableJobs = useMemo(
    () =>
      allJobs.map((job) => ({
        job,
        text: [
          job.company,
          job.position,
          job.location,
          job.description,
          job.notes,
          job.salary,
          ...(job.tags ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
      })),
    [allJobs]
  );

  const visibleJobs = useMemo(() => {
    if (!isFiltering) return allJobs;
    const term = searchQuery.trim().toLowerCase();
    return searchableJobs
      .filter((entry) => entry.text.includes(term))
      .map((entry) => entry.job);
  }, [allJobs, isFiltering, searchQuery, searchableJobs]);

  const config = getColumnConfig(column.name);
  const hasJobs = allJobs.length > 0;
  const canDelete = !hasJobs && columnCount > 1 && !isBusy;

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;

    const rollback = onRenameColumnLocal?.(column._id, trimmed);
    setIsBusy(true);
    try {
      const result = await renameColumn(column._id, trimmed);
      if (result.error) {
        rollback?.();
        toast(result.error, { variant: "error" });
      } else {
        toast(`Renamed column to ${trimmed}`, { variant: "success" });
        setRenameOpen(false);
      }
    } catch (err) {
      rollback?.();
      console.error("Failed to rename column:", err);
      toast("Failed to rename column", { variant: "error" });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleClear() {
    const rollback = onClearColumnLocal?.(column._id);
    setIsBusy(true);
    try {
      const result = await clearColumn(column._id);
      if (!("success" in result)) {
        rollback?.();
        toast(result.error, { variant: "error" });
      } else {
        toast(
          `Cleared ${result.deletedCount} application${
            result.deletedCount === 1 ? "" : "s"
          } from ${column.name}`,
          { variant: "success" }
        );
        setClearOpen(false);
      }
    } catch (err) {
      rollback?.();
      console.error("Failed to clear column:", err);
      toast("Failed to clear column", { variant: "error" });
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDelete() {
    const rollback = onDeleteColumnLocal?.(column._id);
    setIsBusy(true);
    try {
      const result = await deleteColumn(column._id);
      if (result.error) {
        rollback?.();
        toast(result.error, { variant: "error" });
      } else {
        toast(`Deleted column ${column.name}`, { variant: "success" });
        setDeleteOpen(false);
      }
    } catch (err) {
      rollback?.();
      console.error("Failed to delete column:", err);
      toast("Failed to delete column", { variant: "error" });
    } finally {
      setIsBusy(false);
    }
  }

  const badgeLabel = isFiltering
    ? `${visibleJobs.length}/${allJobs.length}`
    : String(allJobs.length);

  return (
    <>
      <Card
        className={`w-full min-w-0 gap-0 overflow-hidden rounded-xl border border-border/70 bg-white p-0 shadow-md shadow-slate-900/5 ${config.border}`}
      >
        <div
          className={`flex items-center justify-between gap-2 border-b border-border/60 px-3.5 py-3 ${config.header}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${config.iconWrap}`}
            >
              {config.icon}
            </span>
            <h2 className="min-w-0 break-words text-sm font-semibold text-foreground">
              {column.name}
            </h2>
            <span
              className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${config.badge}`}
              aria-label={`${allJobs.length} application${
                allJobs.length === 1 ? "" : "s"
              }`}
            >
              {badgeLabel}
            </span>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 rounded-lg text-muted-foreground hover:bg-black/5 hover:text-foreground"
                aria-label={`Column actions for ${column.name}`}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl">
              <DropdownMenuItem
                className="cursor-pointer gap-2"
                onClick={() => {
                  setRenameValue(column.name);
                  setRenameOpen(true);
                }}
              >
                <Pencil className="h-4 w-4" />
                Rename Column
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer gap-2"
                disabled={!hasJobs || isBusy}
                onClick={() => setClearOpen(true)}
              >
                <Eraser className="h-4 w-4" />
                Clear Jobs
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
                disabled={!canDelete}
                onClick={() => setDeleteOpen(true)}
                title={
                  hasJobs
                    ? "Move or delete all job applications first"
                    : columnCount <= 1
                      ? "Cannot delete the last column"
                      : undefined
                }
              >
                <Trash2 className="h-4 w-4" />
                Delete Column
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <CardContent
          ref={setNodeRef}
          className={`flex-1 space-y-2 p-3 min-h-[260px] sm:min-h-[340px] rounded-b-xl transition-shadow ${config.body} ${
            isOver && !isFiltering ? "ring-2 ring-primary/40 ring-inset" : ""
          }`}
        >
          {visibleJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 bg-white/60 px-3 py-8 text-center">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${config.iconWrap}`}
              >
                {config.icon}
              </span>
              <p className="text-xs font-medium text-muted-foreground">
                {isFiltering
                  ? "No matching applications"
                  : `Nothing in ${column.name} yet`}
              </p>
              <p className="text-[11px] text-muted-foreground/80">
                {isFiltering
                  ? "Try a different search."
                  : "Add a role or drag a card here."}
              </p>
            </div>
          ) : (
            <SortableContext
              items={visibleJobs.map((job) => job._id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="space-y-2">
                {visibleJobs.map((job) => (
                  <li key={job._id} className="min-w-0">
                    <SortableJobCard
                      job={
                        job.columnId === column._id
                          ? job
                          : { ...job, columnId: column._id }
                      }
                      columns={sortedColumns}
                      disabled={isFiltering}
                      onMoveJobToColumn={onMoveJobToColumn}
                      onUpdateJobLocal={onUpdateJobLocal}
                      onDeleteJobLocal={onDeleteJobLocal}
                    />
                  </li>
                ))}
              </ul>
            </SortableContext>
          )}

          {!isFiltering && (
            <CreateJobApplicationDialog
              columnId={column._id}
              boardId={boardId}
              onJobCreated={onJobCreated}
            />
          )}
        </CardContent>
      </Card>

      {/* Rename Column Dialog */}
      {renameOpen && (
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] rounded-2xl p-5 sm:max-w-sm sm:p-6">
          <DialogHeader className="space-y-1 pr-10">
            <DialogTitle className="text-lg font-bold">
              Rename Column
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Update the label shown on your board.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4 pt-2" onSubmit={handleRename}>
            <div className="space-y-1.5">
              <Label htmlFor={`rename-${column._id}`} className="text-xs font-semibold">
                Column name
              </Label>
              <Input
                id={`rename-${column._id}`}
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={60}
                required
                autoFocus
                className="h-10 rounded-xl"
              />
            </div>
            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameOpen(false)}
                className="rounded-xl"
              >
                <X className="h-4 w-4" />
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isBusy}
                className="rounded-xl gap-1.5"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      )}

      {/* Clear Column Dialog */}
      {clearOpen && (
      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] rounded-2xl p-5 sm:max-w-sm sm:p-6">
          <DialogHeader className="space-y-1 pr-10">
            <DialogTitle className="text-lg font-bold">
              Clear {column.name}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              This permanently deletes {allJobs.length} application
              {allJobs.length === 1 ? "" : "s"} from this column. This can&apos;t
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setClearOpen(false)}
              className="rounded-xl"
            >
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleClear}
              disabled={isBusy}
              className="rounded-xl gap-1.5"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Eraser className="h-4 w-4" />
              )}
              Clear Jobs
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}

      {/* Delete Column Dialog */}
      {deleteOpen && (
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-[calc(100%-1.5rem)] rounded-2xl p-5 sm:max-w-sm sm:p-6">
          <DialogHeader className="space-y-1 pr-10">
            <DialogTitle className="text-lg font-bold">
              Delete {column.name}?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              This removes the column from your board. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              className="rounded-xl"
            >
              <X className="h-4 w-4" />
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isBusy}
              className="rounded-xl gap-1.5"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete Column
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}
    </>
  );
}

const MemoDroppableColumn = memo(DroppableColumn);

function SortableJobCardInner({
  job,
  columns,
  disabled,
  onMoveJobToColumn,
  onUpdateJobLocal,
  onDeleteJobLocal,
}: {
  job: JobApplication;
  columns: Column[];
  disabled?: boolean;
  onMoveJobToColumn?: (
    jobId: string,
    targetColumnId: string
  ) => Promise<boolean>;
  onUpdateJobLocal?: (
    jobId: string,
    fields: Partial<JobApplication>
  ) => () => void;
  onDeleteJobLocal?: (jobId: string) => () => void;
}) {
  const {
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
    setNodeRef,
  } = useSortable({
    id: job._id,
    disabled,
    data: {
      type: "job",
      job,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="[content-visibility:auto]"
    >
      <JobApplicationCard
        job={job}
        columns={columns}
        dragHandleProps={disabled ? undefined : { ...attributes, ...listeners }}
        onMoveJobToColumn={onMoveJobToColumn}
        onUpdateJobLocal={onUpdateJobLocal}
        onDeleteJobLocal={onDeleteJobLocal}
      />
    </div>
  );
}

const SortableJobCard = memo(SortableJobCardInner);

/** Lightweight static card used only as the drag overlay. */
function StaticJobCard({ job }: { job: JobApplication }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3.5 shadow-lg shadow-slate-900/10">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold uppercase text-primary">
          {job.company?.[0] || "?"}
        </span>
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold leading-tight text-foreground">
            {job.position}
          </p>
          <p className="truncate text-xs font-medium text-muted-foreground">
            {job.company}
          </p>
        </div>
      </div>
      {(job.location || job.salary) && (
        <p className="mt-2 truncate text-[11px] font-medium text-muted-foreground">
          {[job.location, job.salary].filter(Boolean).join(" · ")}
        </p>
      )}
    </div>
  );
}

export default function KanbanBoard({ board, userName }: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const {
    columns,
    error,
    clearError,
    moveJob,
    updateJobLocal,
    deleteJobLocal,
    insertJobLocal,
    renameColumnLocal,
    clearColumnLocal,
    deleteColumnLocal,
  } = useBoard(board);
  const { toast } = useToast();

  const sortedColumns = useMemo(
    () => [...columns].sort((a, b) => a.order - b.order),
    [columns]
  );
  const isFiltering = deferredSearchQuery.trim().length > 0;

  const { totalJobs, stats } = useMemo(() => {
    const total = columns.reduce(
      (sum, column) => sum + (column.jobApplications?.length ?? 0),
      0
    );
    const countMatching = (pattern: RegExp) =>
      columns
        .filter((column) => pattern.test(column.name))
        .reduce(
          (sum, column) => sum + (column.jobApplications?.length ?? 0),
          0
        );
    const interviews = countMatching(/interview/i);
    const offers = countMatching(/offer/i);
    const rejected = countMatching(/reject/i);
    const inProgress = Math.max(0, total - offers - rejected);

    return {
      totalJobs: total,
      stats: [
    {
      label: "Total applications",
      value: total,
      helper: "Across all stages",
      icon: Briefcase,
      tone: "bg-primary/10 text-primary",
    },
    {
      label: "In progress",
      value: inProgress,
      helper: "Active pipeline",
      icon: TrendingUp,
      tone: "bg-sky-100 text-sky-600",
    },
    {
      label: "Interviews",
      value: interviews,
      helper: "In conversation",
      icon: Mic,
      tone: "bg-emerald-100 text-emerald-600",
    },
    {
      label: "Offers",
      value: offers,
      helper: "Offers received",
      icon: Award,
      tone: "bg-amber-100 text-amber-600",
        },
      ],
    };
  }, [columns]);

  const moveJobToColumnEnd = useCallback(
    async (jobApplicationId: string, targetColumnId: string) => {
      const target = columns.find(
        (column) => column._id === targetColumnId
      );
      const count = (target?.jobApplications ?? []).filter(
        (job) => job._id !== jobApplicationId
      ).length;
      return moveJob(jobApplicationId, targetColumnId, count);
    },
    [columns, moveJob]
  );

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  async function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    setActiveId(null);

    if (!over || !board._id) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    let draggedJob: JobApplication | null = null;
    let sourceColumn: Column | null = null;
    let sourceIndex = -1;

    for (const column of sortedColumns) {
      const jobs = sortByOrder(column.jobApplications ?? []);
      const jobIndex = jobs.findIndex((j) => j._id === activeId);
      if (jobIndex !== -1) {
        draggedJob = jobs[jobIndex];
        sourceColumn = column;
        sourceIndex = jobIndex;
        break;
      }
    }

    if (!draggedJob || !sourceColumn) return;

    // Check if dropped in a column or another job
    const targetColumn = sortedColumns.find((col) => col._id === overId);
    const targetJob = sortedColumns
      .flatMap((col) => col.jobApplications ?? [])
      .find((job) => job._id === overId);

    let targetColumnId: string;
    let newOrder: number;

    if (targetColumn) {
      targetColumnId = targetColumn._id;
      const jobsInTarget = sortByOrder(
        (targetColumn.jobApplications ?? []).filter(
          (j) => j._id !== activeId
        )
      );
      newOrder = jobsInTarget.length;
    } else if (targetJob) {
      const targetJobColumn = sortedColumns.find((col) =>
        (col.jobApplications ?? []).some((j) => j._id === targetJob._id)
      );
      targetColumnId = targetJob.columnId || targetJobColumn?._id || "";
      if (!targetColumnId) return;

      const targetColumnObj = sortedColumns.find(
        (col) => col._id === targetColumnId
      );

      if (!targetColumnObj) return;

      const allJobsInTargetOriginal = sortByOrder(
        targetColumnObj.jobApplications ?? []
      );

      const allJobsInTargetFiltered = allJobsInTargetOriginal.filter(
        (j) => j._id !== activeId
      );

      const targetIndexInOriginal = allJobsInTargetOriginal.findIndex(
        (j) => j._id === overId
      );

      const targetIndexInFiltered = allJobsInTargetFiltered.findIndex(
        (j) => j._id === overId
      );

      if (targetIndexInFiltered !== -1) {
        if (sourceColumn._id === targetColumnId) {
          if (sourceIndex < targetIndexInOriginal) {
            newOrder = targetIndexInFiltered + 1;
          } else {
            newOrder = targetIndexInFiltered;
          }
        } else {
          newOrder = targetIndexInFiltered;
        }
      } else {
        newOrder = allJobsInTargetFiltered.length;
      }
    } else {
      return;
    }

    if (!targetColumnId) {
      return;
    }

    const targetColumnName =
      sortedColumns.find((col) => col._id === targetColumnId)?.name ??
      "column";
    const moved = await moveJob(activeId, targetColumnId, newOrder);

    if (moved) {
      toast(`Moved to ${targetColumnName}`, { variant: "success" });
    } else {
      toast("Couldn't move application", { variant: "error" });
    }
  }

  const activeJob = sortedColumns
    .flatMap((col) => col.jobApplications ?? [])
    .find((job) => job._id === activeId);

  return (
    <DndContext
      id="kanban-board"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-1 flex-col gap-6">
        {/* Dashboard header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Job Hunt
            </div>
            <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome back{userName ? `, ${userName}` : ""}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track your job applications from wish list to offer.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {totalJobs > 0 && (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search company, role, tag..."
                  aria-label="Search applications"
                  className="h-10 w-full rounded-xl bg-white pl-9 pr-9 shadow-xs sm:w-64"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <CreateJobApplicationDialog
              boardId={board._id}
              columns={sortedColumns}
              variant="header"
              onJobCreated={insertJobLocal}
            />
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl border border-border/70 bg-white/85 p-3 shadow-sm shadow-slate-900/5 sm:p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                    {stat.label}
                  </p>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 ${stat.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums leading-none text-foreground sm:text-2xl">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {stat.helper}
                </p>
              </div>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="rounded p-1 hover:bg-destructive/10"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {totalJobs === 0 ? (
          <EmptyBoardState
            boardId={board._id}
            columns={sortedColumns}
            onJobCreated={insertJobLocal}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <p>Drag cards between columns to update status.</p>
              {isFiltering && (
                <p>
                  Showing results for &ldquo;{deferredSearchQuery.trim()}&rdquo; — clear
                  search to drag cards.
                </p>
              )}
            </div>

            <div
              role="region"
              aria-label="Job board columns"
              tabIndex={0}
              className="-mx-4 overflow-x-auto overscroll-x-contain px-4 pb-3 custom-scrollbar focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:-mx-1 sm:px-1"
            >
              <ul className="grid grid-flow-col auto-cols-[minmax(17rem,1fr)] items-start gap-3 sm:gap-4">
                {sortedColumns.map((col) => (
                  <li key={col._id} className="min-w-0">
                    <MemoDroppableColumn
                      column={col}
                      columnCount={sortedColumns.length}
                      boardId={board._id}
                      sortedColumns={sortedColumns}
                      searchQuery={deferredSearchQuery}
                      isFiltering={isFiltering}
                      onMoveJobToColumn={moveJobToColumnEnd}
                      onUpdateJobLocal={updateJobLocal}
                      onDeleteJobLocal={deleteJobLocal}
                      onJobCreated={insertJobLocal}
                      onRenameColumnLocal={renameColumnLocal}
                      onClearColumnLocal={clearColumnLocal}
                      onDeleteColumnLocal={deleteColumnLocal}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

      <DragOverlay>
        {activeJob ? (
          <div className="w-[260px] opacity-70">
            <StaticJobCard job={activeJob} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
