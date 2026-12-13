export const springs = {
  snappy: { damping: 30, stiffness: 310, mass: 0.9, overshootClamping: true },
  tactile: { damping: 31, stiffness: 340, mass: 0.9, overshootClamping: true },
  sheet: { damping: 30, stiffness: 300, mass: 0.9, overshootClamping: true },
  buoyant: { damping: 20, stiffness: 140, mass: 0.9 },
  gentle: { damping: 20, stiffness: 130, mass: 0.9 },
  celebration: { damping: 23, stiffness: 190, mass: 0.9 },
};
export function pourMl(seconds: number) {
  'worklet';
  const r = Math.min(1, Math.max(0, seconds - 0.3));
  return Math.floor(
    80 * seconds + 220 * (r ** 3 - 0.5 * r ** 4 + Math.max(0, seconds - 1.3)),
  );
}
