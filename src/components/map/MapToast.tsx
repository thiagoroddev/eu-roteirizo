import { Info } from "lucide-react";
import { cn } from "../../lib/utils";

/** Brief map feedback; useTransientMessage controls dismissal and aria-live announces it. */
export const MapToast = ({ message, className }: { message: string; className?: string }) => (
  <div
    role="status"
    aria-live="polite"
    className={cn(
      "pointer-events-none absolute left-1/2 top-16 z-1100 flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card/95 px-4 py-2 text-sm font-medium text-card-foreground shadow-lg backdrop-blur-sm",
      className
    )}
  >
    <Info aria-hidden className="h-4 w-4 shrink-0 text-primary" />
    <span className="truncate">{message}</span>
  </div>
);
