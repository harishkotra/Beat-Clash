export default function ScorePanel({ score, combo, accuracy, counts, reaction, judgement }) {
  return (
    <div className="score-panel">
      <div className="metric">
        <span>Score</span>
        <strong>{score}</strong>
      </div>
      <div className="metric">
        <span>Combo</span>
        <strong>{combo}</strong>
      </div>
      <div className="metric">
        <span>Accuracy</span>
        <strong>{accuracy.toFixed(1)}%</strong>
      </div>
      <div className="counts">
        <span>P:{counts.perfect}</span>
        <span>G:{counts.good}</span>
        <span>M:{counts.miss}</span>
      </div>
      <div className={`judgement judgement-${judgement?.toLowerCase() || "idle"}`}>
        {judgement || "Tap Space / F / J"}
      </div>
      <div className="reaction">AI Host: {reaction}</div>
    </div>
  );
}
