import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SessionDocumentState } from "../types/consultation";

export interface ConfirmPrintActionsProps {
  session: SessionDocumentState;
  saving: boolean;
  readbackEnabled: boolean;
  readbackSupported: boolean;
  isSpeaking: boolean;
  onToggleReadback: (enabled: boolean) => void;
  onSpeakSummary: () => void;
  onStopReadback: () => void;
  onConfirm: (acknowledgeAmberWarnings: boolean) => Promise<void>;
  onPrint: () => void;
}

export function ConfirmPrintActions({
  session,
  saving,
  readbackEnabled,
  readbackSupported,
  isSpeaking,
  onToggleReadback,
  onSpeakSummary,
  onStopReadback,
  onConfirm,
  onPrint,
}: ConfirmPrintActionsProps) {
  const [amberAckChecked, setAmberAckChecked] = useState(false);

  const openBlockingFlags = session.review_flags.filter(
    (f) => f.blocking && f.resolution === "OPEN"
  );
  const openAmberFlags = session.review_flags.filter(
    (f) => !f.blocking && f.severity === "AMBER_REVIEW" && f.resolution === "OPEN"
  );

  const isEmpty = session.document_status === "EMPTY";
  const isStale =
    session.document_status === "MODIFIED_AFTER_CONFIRMATION" ||
    session.confirmed_snapshot_stale;
  const isConfirmedFresh =
    session.document_status === "CONFIRMED" &&
    session.confirmed_snapshot !== null &&
    !session.confirmed_snapshot_stale;

  useEffect(() => {
    setAmberAckChecked(false);
  }, [session.session_id, session.document_status, openAmberFlags.length]);

  const confirmDisabled =
    saving ||
    isEmpty ||
    openBlockingFlags.length > 0 ||
    (openAmberFlags.length > 0 && !amberAckChecked) ||
    isConfirmedFresh;

  const printDisabled = !isConfirmedFresh;

  const handleConfirmClick = async () => {
    if (confirmDisabled) return;
    await onConfirm(openAmberFlags.length > 0 ? amberAckChecked : true);
  };

  return (
    <section
      className="no-print flex flex-col gap-3 rounded-lg border border-border bg-card p-5"
      aria-label="Clinician confirmation and print actions"
    >
      <div className="space-y-2">
        {isStale && (
          <div
            className="flex items-center gap-2 rounded-md border border-warning-border bg-warning-surface px-3 py-2 text-sm text-warning-foreground"
            role="alert"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Modified after confirmation:</strong> Clinical data changed after your last
              confirmation. Re-confirm before printing.
            </span>
          </div>
        )}

        {isEmpty && (
          <p className="text-sm text-muted-foreground">
            Dictate a consultation note or load the sample consultation before confirming.
          </p>
        )}

        {openBlockingFlags.length > 0 && (
          <div
            className="flex items-center gap-2 rounded-md border border-destructive-border bg-destructive-surface px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Confirmation blocked:</strong> Resolve {openBlockingFlags.length} blocking
              clinical issue(s) (such as missing medicine names) before confirming.
            </span>
          </div>
        )}

        {!isEmpty && openBlockingFlags.length === 0 && openAmberFlags.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={amberAckChecked}
              onChange={(e) => setAmberAckChecked(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>
              I have manually reviewed all {openAmberFlags.length} amber review warning(s) and
              unverified medication details.
            </span>
          </label>
        )}

        {isConfirmedFresh && session.confirmed_snapshot && (
          <div
            className="flex items-center gap-2 rounded-md border border-confirmed-border bg-confirmed-surface px-3 py-2 text-sm text-confirmed-foreground"
            role="status"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Confirmed by clinician at{" "}
              {new Date(session.confirmed_snapshot.confirmed_at).toLocaleTimeString()} — ready to
              print.
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={() => void handleConfirmClick()}
            disabled={confirmDisabled}
            className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              {isConfirmedFresh
                ? "Confirmed"
                : isStale
                  ? "Re-confirm Consultation"
                  : "Confirm Consultation"}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onPrint}
            disabled={printDisabled}
            title={
              printDisabled
                ? "Confirm the clinical document before printing."
                : "Print confirmed consultation record"
            }
            className="gap-2"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Confirmed Document</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <label className="flex cursor-pointer items-center gap-1.5 text-muted-foreground">
            <input
              type="checkbox"
              checked={readbackEnabled}
              disabled={!readbackSupported}
              onChange={(e) => onToggleReadback(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Optional audio readback (off by default)</span>
          </label>

          {readbackEnabled && readbackSupported && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={isSpeaking ? onStopReadback : onSpeakSummary}
              disabled={isEmpty}
              className="gap-1.5"
            >
              {isSpeaking ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isSpeaking ? "Stop Readback" : "Speak Approved Summary"}</span>
            </Button>
          )}

          {!readbackSupported && (
            <span className="text-xs text-muted-foreground">
              Browser voice readback is unavailable in this environment
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
