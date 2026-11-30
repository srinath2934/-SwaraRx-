import type { TranscriptTurn } from "../types/consultation";

interface TranscriptPreviewProps {
  provisionalText: string;
  turns: TranscriptTurn[];
}

export function TranscriptPreview({ provisionalText, turns }: TranscriptPreviewProps) {
  const hasContent = Boolean(provisionalText.trim()) || turns.length > 0;

  return (
    <section className="transcript-panel" aria-label="Transcript">
      <div className="panel-header-row">
        <h2>Transcript</h2>
        {provisionalText.trim() && (
          <span className="badge badge-provisional">Provisional Preview (not yet extracted)</span>
        )}
      </div>

      {!hasContent ? (
        <p className="muted-empty">
          Hold Dictate or Spacebar to speak a clinical note, or click <strong>Load Sample Consultation</strong> to inspect a synthetic demo.
        </p>
      ) : (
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
      )}
    </section>
  );
}
