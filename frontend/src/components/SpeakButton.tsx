import { Mic, MicOff, Square, Loader2, X } from "lucide-react";
import type { CaptureState } from "../types/consultation";

interface SpeakButtonProps {
  captureState: CaptureState;
  captureMode: "DICTATION" | "CORRECTION";
  liveConfigured: boolean;
  connecting?: boolean;
  hasDraft: boolean;
  onStartHold: (mode: "DICTATION" | "CORRECTION") => void;
  onStopHold: () => void;
  onCancel: () => void;
}

export function SpeakButton({
  captureState,
  captureMode,
  liveConfigured,
  connecting = false,
  hasDraft,
  onStartHold,
  onStopHold,
  onCancel,
}: SpeakButtonProps) {
  const isRecording = captureState === "RECORDING";
  const isBusy =
    captureState === "PERMISSION_REQUESTED" ||
    captureState === "FINALIZING" ||
    captureState === "EXTRACTING" ||
    captureState === "CORRECTING";

  const statusLabelMap: Record<CaptureState, string> = {
    IDLE: connecting
      ? "Connecting to backend..."
      : liveConfigured
        ? "Ready to dictate"
        : "Live keys not set",
    PERMISSION_REQUESTED: "Requesting microphone access...",
    RECORDING:
      captureMode === "CORRECTION"
        ? "Listening for voice correction..."
        : "Listening — speak consultation note...",
    FINALIZING: "Finalizing transcript with Sarvam Dictate...",
    EXTRACTING: "Structuring clinical cards with Groq...",
    CORRECTING: "Interpreting targeted voice correction...",
    ERROR: "Action needed — prior draft preserved",
  };

  return (
    <div className="speak-controls">
      <div className="speak-primary-row">
        <button
          type="button"
          className={`btn-dictate ${isRecording && captureMode === "DICTATION" ? "recording" : ""}`}
          disabled={!liveConfigured || (isBusy && !isRecording)}
          onMouseDown={() => {
            if (!isRecording && !isBusy) onStartHold("DICTATION");
          }}
          onMouseUp={() => {
            if (isRecording && captureMode === "DICTATION") onStopHold();
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            if (!isRecording && !isBusy) onStartHold("DICTATION");
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            if (isRecording && captureMode === "DICTATION") onStopHold();
          }}
          aria-pressed={isRecording && captureMode === "DICTATION"}
        >
          {isBusy ? (
            <Loader2 className="icon-spin" size={20} />
          ) : isRecording && captureMode === "DICTATION" ? (
            <Square size={18} />
          ) : liveConfigured ? (
            <Mic size={20} />
          ) : (
            <MicOff size={20} />
          )}
          <span>
            {isRecording && captureMode === "DICTATION"
              ? "Release to Finalize"
              : "Hold to Dictate"}
          </span>
        </button>

        {hasDraft && (
          <button
            type="button"
            className={`btn-correction ${isRecording && captureMode === "CORRECTION" ? "recording" : ""}`}
            disabled={!liveConfigured || (isBusy && !isRecording)}
            onMouseDown={() => {
              if (!isRecording && !isBusy) onStartHold("CORRECTION");
            }}
            onMouseUp={() => {
              if (isRecording && captureMode === "CORRECTION") onStopHold();
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              if (!isRecording && !isBusy) onStartHold("CORRECTION");
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              if (isRecording && captureMode === "CORRECTION") onStopHold();
            }}
          >
            <Mic size={16} />
            <span>
              {isRecording && captureMode === "CORRECTION"
                ? "Release Correction"
                : "Hold for Voice Correction"}
            </span>
          </button>
        )}

        {isRecording && (
          <button type="button" className="btn-cancel-capture" onClick={onCancel}>
            <X size={16} />
            <span>Cancel</span>
          </button>
        )}
      </div>

      <div className="speak-status-row" role="status" aria-live="polite">
        <span className={`state-pill state-${captureState.toLowerCase()}`}>
          {statusLabelMap[captureState]}
        </span>
        <span className="shortcut-hint">
          Shortcut: hold <kbd>Spacebar</kbd> outside text fields
        </span>
      </div>
    </div>
  );
}
