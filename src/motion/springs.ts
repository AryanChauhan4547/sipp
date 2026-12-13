export const springs = {
  snappy: { damping: 21, stiffness: 290 },
  buoyant: { damping: 14, stiffness: 126 },
  gentle: { damping: 18, stiffness: 120, mass: 0.9 },
  tactile: { damping: 18, stiffness: 385 },
  celebration: { damping: 10, stiffness: 180 },
};
export function pourMl(seconds: number) {
  'worklet';
  const r = Math.min(1, Math.max(0, seconds - 0.3));
  return Math.floor(
    80 * seconds + 220 * (r ** 3 - 0.5 * r ** 4 + Math.max(0, seconds - 1.3)),
  );
}
