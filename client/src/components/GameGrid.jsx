export default function GameGrid({ rows = 4, cols = 8, activeBeat = 0, feedback }) {
  const activeCol = ((activeBeat % cols) + cols) % cols;

  return (
    <div className="grid-shell">
      <div className="grid-wrap" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {Array.from({ length: rows * cols }, (_, index) => {
          const col = index % cols;
          const isActive = col === activeCol;
          return (
            <div
              key={index}
              className={`cell ${isActive ? "active" : ""} ${feedback?.flash ? `flash-${feedback.level}` : ""}`}
            />
          );
        })}
      </div>
    </div>
  );
}
