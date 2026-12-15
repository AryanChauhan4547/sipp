export function milestone(fraction: number) {
  'worklet';
  return Math.min(4, Math.max(0, Math.floor(fraction * 4)));
}
// A coprime stride visits all 12 gestures × 10 animated motifs before repeating.
export function dailyMotion(key: string, seed: number) {
  const day = Date.parse(key + 'T00:00:00Z') / 86400000;
  const index = (((day * 37 + seed) % 120) + 120) % 120;
  return { gesture: index % 12, motif: Math.floor(index / 12) };
}
export function gesturePose(id: number, t: number) {
  'worklet';
  const a = Math.sin(t),
    b = Math.cos(t),
    beat = 1 - b;
  switch (id) {
    case 0:
      return [5 * a, 2 * Math.sin(2 * t), 0.08 * a];
    case 1:
      return [0, -4 * beat, 0.06 * Math.sin(2 * t)];
    case 2:
      return [6 * b, 3 * a, -0.06 * b];
    case 3:
      return [3 * Math.sin(2 * t), -5 * a * a, 0.11 * a];
    case 4:
      return [0, 2 * b, 0.14 * a * a * a];
    case 5:
      return [5 * a, -2 * beat, 0.09 * b];
    case 6:
      return [3 * b, 2 * a, -0.14 * a * a];
    case 7:
      return [3 * a * a, -5 * beat * 0.6, 0.08 * a * a];
    case 8:
      return [-4 * a, 2 * Math.sin(3 * t), 0.04 * Math.sin(2 * t)];
    case 9:
      return [2 * a, -4 * Math.pow(a, 4), 0.12 * b];
    case 10:
      return [6 * a, 0, -0.12 * a];
    default:
      return [2 * b, -6 * Math.pow(beat / 2, 3), 0.09 * Math.sin(3 * t)];
  }
}
