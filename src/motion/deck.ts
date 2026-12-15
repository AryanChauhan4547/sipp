// A per-install shuffle keeps each complete deck distinct, even after a restart.
export function pick(length: number, seed: number, slot: number) {
  const deck = Array.from({ length }, (_, i) => i);
  let x = seed | 0;
  for (let i = length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((x / 4294967296) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck[((slot % length) + length) % length];
}
