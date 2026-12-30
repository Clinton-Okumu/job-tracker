import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import React from "react";

interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl";
  label?: string;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
  xl: "h-12 w-12",
};

export function Spinner({
  size = "md",
  label,
  className,
  ...props
}: SpinnerProps) {
  return (
    <div
      role="status"
      className={cn("flex flex-col items-center justify-center gap-3", className)}
      {...props}
    >
      <Loader2
        aria-hidden="true"
        className={cn("animate-spin text-primary", sizeClasses[size])}
      />
      <p className="text-sm font-medium text-muted-foreground">
        {label || "Loading..."}
      </p>
    </div>
  );
}

export function LoadingScreen({
  label = "Loading...",
}: {
  label?: string;
}) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center p-8">
      <Spinner size="xl" label={label} />
    </div>
  );
}

function SkeletonBar({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("board-skeleton-bar rounded-lg bg-slate-200/80", className)}
    />
  );
}

/** Board-shaped placeholder shown while the dashboard data loads. */
export function BoardSkeleton() {
  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 via-white to-white">
      <div className="mx-auto w-full max-w-[1600px] p-3 sm:p-6 lg:p-8">
        <p role="status" className="visually-hidden">
          Loading your board…
        </p>
        <div
          aria-busy="true"
          aria-hidden="true"
          inert
          className="animate-pulse motion-reduce:animate-none"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <SkeletonBar className="h-3 w-20" />
              <SkeletonBar className="h-8 w-64 max-w-[70vw]" />
              <SkeletonBar className="h-4 w-80 max-w-[80vw]" />
            </div>
            <SkeletonBar className="h-11 w-full rounded-xl sm:w-64" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {["a", "b", "c", "d"].map((key) => (
              <SkeletonBar key={key} className="h-24 rounded-xl" />
            ))}
          </div>

          <div className="mt-6 flex gap-3 overflow-hidden sm:gap-4">
            {["a", "b", "c", "d", "e"].map((key) => (
              <div
                key={key}
                className="min-w-[17rem] flex-1 rounded-xl border border-border/70 bg-white p-3"
              >
                <SkeletonBar className="h-7 rounded-lg" />
                <div className="mt-3 space-y-2">
                  <SkeletonBar className="h-24 rounded-xl" />
                  <SkeletonBar className="h-24 rounded-xl" />
                  <SkeletonBar className="h-24 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
