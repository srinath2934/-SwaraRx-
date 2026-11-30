import { Mic, MicOff, Square, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CaptureState } from "../types/consultation";

interface SpeakButtonProps {
  captureState: CaptureState;
  captureMode: "DICTATION" | "CORRECTION";
  isHandsFree: boolean;
  liveConfigured: boolean;
  connecting?: boolean;
  hasDraft: boolean;
  onToggleDictation: () => void;
  onStartHold: (mode: "DICTATION" | "CORRECTION") => void;
  onStopHold: () => void;
  onCancel: () => void;
}

export function SpeakButton({
  captureState,
  captureMode,
  isHandsFree,
  liveConfigured,
  connecting = false,
  hasDraft,
  onToggleDictation,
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

  const isHandsFreeRecording = isRecording && captureMode === "DICTATION" && isHandsFree;
  const isHoldDictating = isRecording && captureMode === "DICTATION" && !isHandsFree;

  const statusLabelMap: Record<CaptureState, string> = {
    IDLE: connecting
      ? "Connecting to backend..."
      : liveConfigured
        ? "Ready to dictate"
        : "Live keys not set",
    PERMISSION_REQUESTED: "Waiting for microphone permission...",
    RECORDING:
      captureMode === "CORRECTION"
        ? "Listening for voice correction..."
        : isHandsFree
          ? "Listening hands-free — tap Stop & Transcribe or press F9"
          : "Listening — release Hold or Spacebar to transcribe",
    FINALIZING: "Finalizing transcript with Sarvam Dictate...",
    EXTRACTING: "Structuring clinical cards with Groq...",
    CORRECTING: "Interpreting targeted voice correction...",
    ERROR: "Action needed — prior draft preserved",
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="lg"
          disabled={!liveConfigured || isBusy || (isRecording && !isHandsFreeRecording)}
          onClick={onToggleDictation}
          aria-pressed={isHandsFreeRecording}
          title={
            isHandsFreeRecording
              ? "Stop hands-free dictation and transcribe (F9 or Ctrl+M)"
              : "Tap once to dictate hands-free — no need to hold (F9 or Ctrl+M)"
          }
          className={
            isHandsFreeRecording
              ? "h-11 min-w-[185px] gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              : "h-11 min-w-[185px] gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          }
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : isHandsFreeRecording ? (
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : liveConfigured ? (
            <Mic className="h-4 w-4" aria-hidden="true" />
          ) : (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="text-sm font-medium">
            {isHandsFreeRecording ? "Stop & Transcribe" : "Tap to Dictate"}
          </span>
        </Button>

        <Button
          type="button"
          variant={isHoldDictating ? "destructive" : "outline"}
          size="lg"
          disabled={!liveConfigured || (isBusy && !isRecording) || (isRecording && !isHoldDictating)}
          onMouseDown={() => {
            if (!isRecording && !isBusy) onStartHold("DICTATION");
          }}
          onMouseUp={() => {
            if (isHoldDictating) onStopHold();
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            if (!isRecording && !isBusy) onStartHold("DICTATION");
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            if (isHoldDictating) onStopHold();
          }}
          aria-pressed={isHoldDictating}
          className="h-11 gap-2"
        >
          {isHoldDictating ? (
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : liveConfigured ? (
            <Mic className="h-4 w-4" aria-hidden="true" />
          ) : (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="text-sm font-medium">
            {isHoldDictating ? "Release to Finalize" : "Hold to Dictate"}
          </span>
        </Button>

        {hasDraft && (
          <Button
            type="button"
            variant={isRecording && captureMode === "CORRECTION" ? "destructive" : "outline"}
            size="lg"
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
            aria-pressed={isRecording && captureMode === "CORRECTION"}
            className="h-11 gap-2"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-medium">
              {isRecording && captureMode === "CORRECTION"
                ? "Release to Correct"
                : "Hold for Voice Correction"}
            </span>
          </Button>
        )}

        {(isRecording || captureState === "PERMISSION_REQUESTED") && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="gap-1">
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={`state-pill inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium ${
            isRecording
              ? "border-destructive-border bg-destructive-surface text-destructive"
              : captureState === "ERROR"
                ? "border-destructive-border bg-destructive-surface text-destructive"
                : isBusy
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-border bg-muted text-muted-foreground"
          }`}
          role="status"
        >
          {isRecording && <span className="h-1.5 w-1.5 rounded-full bg-destructive" />}
          {statusLabelMap[captureState]}
        </span>
        <span className="text-muted-foreground">
          Tap green button or press{" "}
          <kbd
            title="Hands-free toggle (F9 or Ctrl+M)"
            className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground"
          >
            F9
          </kbd>{" "}
          (hands-free) · Hold{" "}
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            Spacebar
          </kbd>
        </span>
      </div>
    </div>
  );
}
