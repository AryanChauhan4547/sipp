export const springs = {
  snappy: { damping: 32, stiffness: 320, mass: 0.9, overshootClamping: true },
  tactile: { damping: 32, stiffness: 340, mass: 0.9, overshootClamping: true },
  sheet: { damping: 32, stiffness: 300, mass: 0.9, overshootClamping: true },
  buoyant: { damping: 24, stiffness: 160, mass: 0.9, overshootClamping: true },
  gentle: { damping: 24, stiffness: 150, mass: 0.9, overshootClamping: true },
  celebration: {
    damping: 28,
    stiffness: 220,
    mass: 0.9,
    overshootClamping: true,
  },
};
export function pourMl(seconds: number) {
  'worklet';
  const r = Math.min(1, Math.max(0, seconds - 0.3));
  return Math.floor(
    80 * seconds + 220 * (r ** 3 - 0.5 * r ** 4 + Math.max(0, seconds - 1.3)),
  );
}
