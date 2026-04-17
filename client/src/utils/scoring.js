export const JUDGEMENT = {
  PERFECT: "Perfect",
  GOOD: "Good",
  MISS: "Miss"
};

export function classifyTap(deltaMs) {
  const abs = Math.abs(deltaMs);
  if (abs <= 50) return JUDGEMENT.PERFECT;
  if (abs <= 120) return JUDGEMENT.GOOD;
  return JUDGEMENT.MISS;
}

export function scoreTap(judgement) {
  if (judgement === JUDGEMENT.PERFECT) return 300;
  if (judgement === JUDGEMENT.GOOD) return 120;
  return 0;
}

export function nextCombo(currentCombo, judgement) {
  return judgement === JUDGEMENT.MISS ? 0 : currentCombo + 1;
}

export function calculateAccuracy(counts) {
  const total = counts.perfect + counts.good + counts.miss;
  if (!total) return 0;
  const weighted = counts.perfect * 1 + counts.good * 0.7;
  return (weighted / total) * 100;
}

export function aiReaction(judgement) {
  const bank = {
    Perfect: ["you snapped", "that flow is surgical", "clean delivery 🔥"],
    Good: ["solid pocket", "not bad, keep pressure", "you riding the beat"],
    Miss: ["off beat bro 😭", "reset and lock in", "late swing, tighten up"]
  };

  const options = bank[judgement] || bank.Good;
  return options[Math.floor(Math.random() * options.length)];
}
