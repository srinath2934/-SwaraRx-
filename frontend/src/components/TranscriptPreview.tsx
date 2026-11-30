import type { TranscriptTurn } from "../types/consultation";

interface TranscriptPreviewProps {
  provisionalText: string;
  turns: TranscriptTurn[];
}

export function TranscriptPreview({ provisionalText, turns }: TranscriptPreviewProps) {
  const hasProvisional = provisionalText.trim().length > 0;
  const hasFinalized = turns.length > 0;
  if (!hasProvisional && !hasFinalized) {
    return null;
  }

  return (
    <section
      className="transcript-panel rounded-lg border border-border bg-card p-5"
      aria-label="Transcript"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-[18px] font-semibold leading-snug text-foreground">
          Live Transcript
        </h2>
        <span className="text-xs font-medium text-muted-foreground">
          {hasProvisional ? "Provisional Preview (not yet extracted)" : "Finalized Transcript"}
        </span>
      </div>

      <div className="mt-3 flex max-h-[200px] flex-col gap-2.5 overflow-y-auto">
        {turns.map((turn) => (
          <div
            key={`${turn.attempt_id}-${turn.utterance_idx}`}
            className="space-y-1 rounded-md border border-border bg-muted/40 px-3.5 py-2.5"
          >
            <span
              className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                turn.kind === "CORRECTION"
                  ? "bg-accent text-accent-foreground"
                  : "bg-confirmed-surface text-confirmed-foreground"
              }`}
            >
              {turn.kind === "CORRECTION" ? "Final Correction" : "Finalized"}
            </span>
            <p className="text-[17px] font-medium leading-relaxed text-foreground whitespace-pre-wrap">
              {turn.final_transcript}
            </p>
          </div>
        ))}

        {hasProvisional && (
          <div className="space-y-1 rounded-md border border-dashed border-warning-border bg-warning-surface/60 px-3.5 py-2.5">
            <span className="inline-block rounded bg-warning-surface px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warning-foreground">
              Provisional
            </span>
            <p className="text-[17px] italic leading-relaxed text-muted-foreground whitespace-pre-wrap">
              {provisionalText}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
