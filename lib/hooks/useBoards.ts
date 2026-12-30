"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board, Column, JobApplication } from "../models/models.types";
import { updateJobApplication } from "../actions/job-applications";
import { applyMoveToColumns } from "../ordering";

interface BoardState {
  source: Board | null | undefined;
  columns: Column[];
}

export function useBoard(initialBoard?: Board | null) {
  const [local, setLocal] = useState<BoardState>(() => ({
    source: initialBoard,
    columns: initialBoard?.columns ?? [],
  }));
  const [error, setError] = useState<string | null>(null);

  // Derive fresh server data whenever the initialBoard prop changes, while
  // keeping optimistic local state until the next server refresh arrives.
  const columns = useMemo(
    () =>
      local.source === initialBoard
        ? local.columns
        : initialBoard?.columns ?? [],
    [local, initialBoard]
  );
  const board = initialBoard ?? null;

  // Stable latest-value refs so callbacks can be memoized (memoized board
  // columns/cards bail out only when their callback props are stable).
  const columnsRef = useRef(columns);
  const initialBoardRef = useRef(initialBoard);
  useEffect(() => {
    columnsRef.current = columns;
    initialBoardRef.current = initialBoard;
  }, [columns, initialBoard]);

  const moveJob = useCallback(
    async (
      jobApplicationId: string,
      newColumnId: string,
      newOrder: number
    ): Promise<boolean> => {
      const previousColumns = columnsRef.current;
      const nextColumns = applyMoveToColumns(
        previousColumns,
        jobApplicationId,
        newColumnId,
        newOrder
      );

      setError(null);
      setLocal({ source: initialBoardRef.current, columns: nextColumns });

      try {
        const result = await updateJobApplication(jobApplicationId, {
          columnId: newColumnId,
          order: newOrder,
        });

        if (result.error) {
          throw new Error(result.error);
        }

        return true;
      } catch (err) {
        setLocal({
          source: initialBoardRef.current,
          columns: previousColumns,
        });
        setError(
          err instanceof Error
            ? err.message
            : "Failed to move job application"
        );
        return false;
      }
    },
    []
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /** Optimistically patch a job everywhere it appears; returns a rollback. */
  const updateJobLocal = useCallback(
    (jobApplicationId: string, fields: Partial<JobApplication>) => {
      const previousColumns = columnsRef.current;
      setError(null);
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns.map((column) => ({
          ...column,
          jobApplications: (column.jobApplications ?? []).map((job) =>
            job._id === jobApplicationId ? { ...job, ...fields } : job
          ),
        })),
      });
      return () =>
        setLocal({
          source: initialBoardRef.current,
          columns: previousColumns,
        });
    },
    []
  );

  /** Optimistically remove a job; returns a rollback. */
  const deleteJobLocal = useCallback((jobApplicationId: string) => {
    const previousColumns = columnsRef.current;
    setError(null);
    setLocal({
      source: initialBoardRef.current,
      columns: previousColumns.map((column) => ({
        ...column,
        jobApplications: (column.jobApplications ?? []).filter(
          (job) => job._id !== jobApplicationId
        ),
      })),
    });
    return () =>
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns,
      });
  }, []);

  /** Insert a server-created job into local state; returns a rollback. */
  const insertJobLocal = useCallback((job: JobApplication) => {
    const previousColumns = columnsRef.current;
    setError(null);
    setLocal({
      source: initialBoardRef.current,
      columns: previousColumns.map((column) =>
        column._id === job.columnId
          ? {
              ...column,
              jobApplications: [...(column.jobApplications ?? []), job],
            }
          : column
      ),
    });
    return () =>
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns,
      });
  }, []);

  const renameColumnLocal = useCallback(
    (columnId: string, name: string) => {
      const previousColumns = columnsRef.current;
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns.map((column) =>
          column._id === columnId ? { ...column, name } : column
        ),
      });
      return () =>
        setLocal({
          source: initialBoardRef.current,
          columns: previousColumns,
        });
    },
    []
  );

  const clearColumnLocal = useCallback((columnId: string) => {
    const previousColumns = columnsRef.current;
    setLocal({
      source: initialBoardRef.current,
      columns: previousColumns.map((column) =>
        column._id === columnId
          ? { ...column, jobApplications: [] }
          : column
      ),
    });
    return () =>
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns,
      });
  }, []);

  const deleteColumnLocal = useCallback((columnId: string) => {
    const previousColumns = columnsRef.current;
    setLocal({
      source: initialBoardRef.current,
      columns: previousColumns.filter(
        (column) => column._id !== columnId
      ),
    });
    return () =>
      setLocal({
        source: initialBoardRef.current,
        columns: previousColumns,
      });
  }, []);

  return {
    board,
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
  };
}
