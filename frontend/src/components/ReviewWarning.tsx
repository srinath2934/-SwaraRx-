import { AlertTriangle, CheckCircle2 } from "lucide-react";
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
    <div className={`review-warning-list ${compact ? "compact" : ""}`}>
      {openFlags.map((flag) => (
        <div
          key={flag.flag_id}
          className={`review-warning ${flag.blocking ? "warning-blocking" : "warning-amber"}`}
          role="alert"
        >
          <AlertTriangle size={15} />
          <span className="warning-text">{flag.message}</span>
          {!flag.blocking && onAcknowledge && (
            <button
              type="button"
              className="btn-ack-flag"
              onClick={() => onAcknowledge(flag.flag_id)}
              title="Mark this field as reviewed"
            >
              <CheckCircle2 size={13} />
              <span>Reviewed</span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
