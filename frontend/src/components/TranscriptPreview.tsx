import type { TranscriptTurn } from "../types/consultation";

interface TranscriptPreviewProps {
  provisionalText: string;
  turns: TranscriptTurn[];
}

export function TranscriptPreview({ provisionalText, turns }: TranscriptPreviewProps) {
  const hasContent = Boolean(provisionalText.trim()) || turns.length > 0;
  if (!hasContent) {
    return null;
  }

  return (
    <section className="transcript-panel" aria-label="Transcript">
      <div className="panel-header-row">
        <h2>Live Transcript</h2>
        {provisionalText.trim() && (
          <span className="badge badge-provisional">Provisional Preview (not yet extracted)</span>
        )}
      </div>

      <div className="transcript-stream">
        {turns.map((turn) => (
          <div
            key={`${turn.attempt_id}-${turn.utterance_idx}`}
            className={`transcript-turn ${turn.kind === "CORRECTION" ? "turn-correction" : "turn-dictation"}`}
          >
            <span className={`badge ${turn.kind === "CORRECTION" ? "badge-correction" : "badge-final"}`}>
              {turn.kind === "CORRECTION" ? "Final Correction" : "Finalized"}
            </span>
            <p>{turn.final_transcript}</p>
          </div>
        ))}

        {provisionalText.trim() && (
          <div className="transcript-turn turn-provisional">
            <span className="badge badge-provisional">Provisional</span>
            <p>{provisionalText}</p>
          </div>
        )}
      </div>
    </section>
  );
}
