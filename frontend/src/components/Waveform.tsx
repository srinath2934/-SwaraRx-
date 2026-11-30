interface WaveformProps {
  levels: number[];
  active: boolean;
}

export function Waveform({ levels, active }: WaveformProps) {
  const latest = levels[levels.length - 1] ?? 0;
  const meterPercent = active ? Math.round(Math.max(0, Math.min(1, latest)) * 100) : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        className={`flex h-10 items-center justify-between gap-1 rounded-md border px-3 py-1.5 ${
          active ? "border-primary/40 bg-accent/60" : "border-border bg-muted/60"
        }`}
        aria-label={active ? "Microphone audio activity active" : "Microphone idle"}
      >
        {levels.map((level, idx) => (
          <span
            key={idx}
            className={`flex-1 rounded-full transition-[height] duration-75 ${
              active ? "bg-primary" : "bg-muted-foreground/30"
            }`}
            style={{
              minHeight: "3px",
              height: `${Math.round((active ? level : 0.08) * 100)}%`,
            }}
          />
        ))}
      </div>
      {active && (
        <div className="flex items-center gap-2">
          <div
            role="meter"
            aria-label="Live microphone input level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={meterPercent}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary transition-[width] duration-75"
              style={{ width: `${meterPercent}%` }}
            />
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">{meterPercent}% input</span>
        </div>
      )}
    </div>
  );
}
