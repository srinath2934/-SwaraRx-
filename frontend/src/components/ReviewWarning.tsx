import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReviewFlag } from "../types/consultation";

interface ReviewWarningProps {
  flags: ReviewFlag[];
  onAcknowledge?: (flagId: string) => void;
  compact?: boolean;
}

export function ReviewWarning({ flags, onAcknowledge, compact = false }: ReviewWarningProps) {
  const openFlags = flags.filter((f) => f.resolution === "OPEN");
  if (openFlags.length === 0) return null;

  return (
    <div className={`flex flex-col gap-1.5 ${compact ? "text-xs" : "text-sm"}`}>
      {openFlags.map((flag) => (
        <div
          key={flag.flag_id}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 ${
            flag.blocking
              ? "border-destructive-border bg-destructive-surface text-destructive"
              : "border-warning-border bg-warning-surface text-warning-foreground"
          }`}
          role="alert"
        >
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{flag.message}</span>
          </div>
          {!flag.blocking && onAcknowledge && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onAcknowledge(flag.flag_id)}
              title="Mark this field as reviewed"
              className="h-6 shrink-0 gap-1 border-warning-border bg-card px-2 text-xs text-warning-foreground hover:bg-warning-surface"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>Reviewed</span>
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
