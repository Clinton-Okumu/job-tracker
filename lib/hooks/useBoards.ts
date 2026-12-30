"use client";

import { useState } from "react";
import { Board, Column } from "../models/models.types";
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
  const columns =
    local.source === initialBoard
      ? local.columns
      : initialBoard?.columns ?? [];
  const board = initialBoard ?? null;

  async function moveJob(
    jobApplicationId: string,
    newColumnId: string,
    newOrder: number
  ): Promise<boolean> {
    const previousColumns = columns;
    const nextColumns = applyMoveToColumns(
      previousColumns,
      jobApplicationId,
      newColumnId,
      newOrder
    );

    setError(null);
    setLocal({ source: initialBoard, columns: nextColumns });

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
      setLocal({ source: initialBoard, columns: previousColumns });
      setError(
        err instanceof Error
          ? err.message
          : "Failed to move job application"
      );
      return false;
    }
  }

  function clearError() {
    setError(null);
  }

  return { board, columns, error, clearError, moveJob };
}
