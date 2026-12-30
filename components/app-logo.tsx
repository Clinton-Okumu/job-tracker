import { cn } from "@/lib/utils";

export default function AppLogo({
  className,
  title = "Job Tracker logo",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={title}
      className={cn("shrink-0", className)}
    >
      <rect width="48" height="48" rx="12" fill="#d63355" />
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18.9 19.5v-2.6a2.2 2.2 0 0 1 2.2-2.2h5.8a2.2 2.2 0 0 1 2.2 2.2v2.6" />
        <rect x="12.5" y="19.5" width="23" height="16.5" rx="3.2" />
        <path d="M18.9 19.5v16.5M29.1 19.5v16.5" />
      </g>
    </svg>
  );
}
