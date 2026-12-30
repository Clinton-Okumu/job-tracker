"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "success" | "error" | "info";

interface ToastOptions {
  variant?: ToastVariant;
  duration?: number;
}

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  duration: number;
}

interface ToastContextValue {
  toast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }

  return context;
}

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-border bg-white text-foreground",
};

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => onDismiss(item.id), item.duration);
    return () => window.clearTimeout(timer);
  }, [paused, item.id, item.duration, onDismiss]);

  const Icon =
    item.variant === "success"
      ? CheckCircle2
      : item.variant === "error"
        ? AlertCircle
        : Info;

  return (
    <div
      className={cn(
        "pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-lg shadow-black/5",
        VARIANT_STYLES[item.variant]
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="flex-1 leading-snug break-words">{item.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        className="-mr-1 -mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
        aria-label="Close notification"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [latestAnnouncement, setLatestAnnouncement] = useState("");

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message: string, options?: ToastOptions) => {
    const id = ++nextId.current;
    const variant = options?.variant ?? "info";
    const duration = options?.duration ?? 5000;

    setToasts((current) => [
      ...current.slice(-2),
      { id, message, variant, duration },
    ]);
    setLatestAnnouncement(message);

    if (typeof window !== "undefined") {
      const win = window as Window & {
        ariaNotify?: (announcement: string) => void;
      };
      if (typeof win.ariaNotify === "function") {
        win.ariaNotify(message);
      }
    }
  }, []);

  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover) return;

    const supportsPopover = typeof popover.showPopover === "function";

    try {
      if (toasts.length > 0) {
        if (supportsPopover && !popover.matches(":popover-open")) {
          popover.showPopover();
        }
      } else if (supportsPopover && popover.matches(":popover-open")) {
        popover.hidePopover();
      }
    } catch {
      // Ignore popover API errors; CSS fallback keeps toasts visible.
    }
  }, [toasts.length]);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        ref={popoverRef}
        // popover="manual" keeps the stack visible until dismissed manually or
        // by its timer; CSS falls back to a fixed container when unsupported.
        {...({ popover: "manual" } as Record<string, string>)}
        role="region"
        aria-label="Notifications"
        className={cn("toast-popover", toasts.length > 0 && "is-open")}
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>

      <div aria-live="polite" role="status" className="sr-only">
        {latestAnnouncement}
      </div>
    </ToastContext.Provider>
  );
}
