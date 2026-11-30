import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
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
      className="confirm-print-panel no-print"
      aria-label="Clinician confirmation and print actions"
    >
      <div className="confirm-status-column">
        {isStale && (
          <div className="stale-warning-banner" role="alert">
            <AlertTriangle size={17} />
            <span>
              <strong>Modified after confirmation:</strong> Clinical data changed after your last
              confirmation. Re-confirm before printing.
            </span>
          </div>
        )}

        {isEmpty && (
          <p className="confirm-helper-text">
            Dictate a consultation note or load the sample consultation before confirming.
          </p>
        )}

        {openBlockingFlags.length > 0 && (
          <div className="blocking-gate-banner" role="alert">
            <AlertTriangle size={17} />
            <span>
              <strong>Confirmation blocked:</strong> Resolve {openBlockingFlags.length} blocking
              issue(s) before confirming.
            </span>
          </div>
        )}

        {openAmberFlags.length > 0 && openBlockingFlags.length === 0 && !isEmpty && (
          <label className="amber-ack-checkbox">
            <input
              type="checkbox"
              checked={amberAckChecked}
              onChange={(e) => setAmberAckChecked(e.target.checked)}
              disabled={saving}
            />
            <span>
              I have manually reviewed all {openAmberFlags.length} amber review warning(s) and
              unverified medication details.
            </span>
          </label>
        )}

        {isConfirmedFresh && session.confirmed_snapshot && (
          <div className="confirmed-status-banner" role="status">
            <CheckCircle2 size={17} />
            <span>
              <strong>Confirmed</strong> at{" "}
              {new Date(session.confirmed_snapshot.confirmed_at).toLocaleString()}
              {session.is_demo ? " (DEMO synthetic snapshot)" : ""}
            </span>
          </div>
        )}
      </div>

      <div className="confirm-actions-row">
        <div className="confirm-primary-buttons">
          <button
            type="button"
            className="btn-confirm-doc"
            onClick={() => void handleConfirmClick()}
            disabled={confirmDisabled}
          >
            <ShieldCheck size={17} />
            <span>
              {isConfirmedFresh
                ? "Confirmed"
                : isStale
                  ? "Re-confirm Consultation"
                  : "Confirm Consultation"}
            </span>
          </button>

          <button
            type="button"
            className="btn-print-doc"
            onClick={onPrint}
            disabled={printDisabled}
            title={
              printDisabled
                ? "Confirm the consultation first to enable printing"
                : "Print confirmed consultation summary"
            }
          >
            <Printer size={17} />
            <span>Print Confirmed Document</span>
          </button>
        </div>

        <div className="readback-controls">
          <label className="readback-toggle">
            <input
              type="checkbox"
              checked={readbackEnabled}
              onChange={(e) => onToggleReadback(e.target.checked)}
            />
            <span>Optional audio readback (off by default)</span>
          </label>

          {readbackEnabled && (
            <div className="readback-action-area">
              {!readbackSupported ? (
                <span className="readback-unavailable" role="status">
                  Browser voice readback is unavailable in this environment.
                </span>
              ) : isSpeaking ? (
                <button
                  type="button"
                  className="btn-readback-stop"
                  onClick={onStopReadback}
                >
                  <VolumeX size={15} />
                  <span>Stop Readback</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-readback-speak"
                  onClick={onSpeakSummary}
                  disabled={isEmpty}
                >
                  <Volume2 size={15} />
                  <span>Speak Approved Summary</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
