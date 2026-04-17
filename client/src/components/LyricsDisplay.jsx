export default function LyricsDisplay({ timeline, currentWordId, hook }) {
  return (
    <div className="lyrics-shell">
      <div className="hook">{hook}</div>
      <div className="lyrics-line">
        {timeline.map((item) => (
          <span
            key={item.id}
            className={`word ${currentWordId === item.id ? "word-active" : ""}`}
          >
            {item.word}{" "}
          </span>
        ))}
      </div>
    </div>
  );
}
