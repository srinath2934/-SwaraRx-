interface WaveformProps {
  levels: number[];
  active: boolean;
}

export function Waveform({ levels, active }: WaveformProps) {
  return (
    <div
      className={`waveform-box ${active ? "active" : ""}`}
      aria-label={active ? "Microphone audio activity active" : "Microphone idle"}
    >
      {levels.map((level, idx) => (
        <span
          key={idx}
          className="waveform-bar"
          style={{
            height: `${Math.round((active ? level : 0.08) * 100)}%`,
          }}
        />
      ))}
    </div>
  );
}
