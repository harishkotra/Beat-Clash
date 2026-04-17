export function buildWordTimeline(structure) {
  const timeline = [];

  structure.forEach((segment, lineIndex) => {
    const words = segment.line.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;

    const startBeat = Number(segment.timing?.start_beat || 0);
    const duration = Number(segment.timing?.duration_beats || 1);
    const wordDuration = duration / words.length;

    words.forEach((word, idx) => {
      timeline.push({
        id: `${lineIndex}-${idx}`,
        word,
        lineIndex,
        startBeat: startBeat + idx * wordDuration,
        endBeat: startBeat + (idx + 1) * wordDuration
      });
    });
  });

  return timeline;
}

export function getNearestBeatDeltaMs(tapTime, beatTimes) {
  if (!beatTimes.length) return null;

  let nearest = beatTimes[0];
  let smallestDiff = Math.abs(tapTime - nearest);

  for (let i = 1; i < beatTimes.length; i += 1) {
    const diff = Math.abs(tapTime - beatTimes[i]);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      nearest = beatTimes[i];
    }
  }

  return (tapTime - nearest) * 1000;
}

export function getCurrentWord(timeline, beatPosition) {
  return timeline.find((item) => beatPosition >= item.startBeat && beatPosition < item.endBeat) || null;
}
