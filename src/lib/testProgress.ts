// Store the full count. Only the visual scale saturates at 100 tests.
export function progressStyle(count: number) {
  const n = Math.max(0, Math.min(100, count));
  const growing = n <= 70;
  const t = growing ? n / 70 : (n - 70) / 30;
  const from = growing ? [109, 152, 60] : [17, 72, 23];
  const to = growing ? [17, 72, 23] : [203, 48, 47];
  const rgb = from.map((value, i) => Math.round(value + (to[i] - value) * t));
  return {
    color: "rgb(" + rgb.join(", ") + ")",
    weight: Math.round(300 + 600 * (growing ? t : 1 - t)),
  };
}

// The goal is 100 reviews per current word. Ignore records for deleted words.
export function reviewPercent(words: readonly { id: string }[], counts: ReadonlyMap<string, number>) {
  if (!words.length) return 0;
  const total = words.reduce((sum, word) => sum + (counts.get(word.id) ?? 0), 0);
  return (total / (words.length * 100)) * 100;
}
