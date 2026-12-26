const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const number = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function normaliseCues(input) {
  if (!Array.isArray(input)) throw new Error('Cues must be a list');
  if (input.length > 200) throw new Error('Too many cues (maximum 200)');
  const cues = input.map((cue, index) => {
    const startMs = Math.round(number(cue?.startMs, 0, 86_400_000, 0));
    const endMs = Math.round(number(cue?.endMs, 0, 86_400_000, startMs));
    if (endMs <= startMs) throw new Error(`Cue ${index + 1}: the end must be after the start`);
    return {
      id: text(cue?.id, 64) || `c${index + 1}`,
      label: text(cue?.label, 200),
      mood: text(cue?.mood, 200),
      trackId: text(cue?.trackId, 200),
      startMs,
      endMs,
      volumeDb: number(cue?.volumeDb, -60, 0, -18),
      fadeInMs: Math.round(number(cue?.fadeInMs, 0, 60_000, 1000)),
      fadeOutMs: Math.round(number(cue?.fadeOutMs, 0, 60_000, 1000)),
      note: text(cue?.note, 1000),
    };
  });
  return cues.sort((a, b) => a.startMs - b.startMs);
}
