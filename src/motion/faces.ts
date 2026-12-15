import { pick } from './deck';

// Local eye coordinates. Mirror the contours, but keep the catchlight on the same side.
const eyes = [
  'M0 -8 A8 8 0 1 1 -.01 -8Z',
  'M0 -10 A6 10 0 1 1 -.01 -10Z',
  'M-9 -3 Q-10 -11 0 -9 Q10 -11 9 -3 Q9 3 0 10 Q-9 3 -9 -3Z',
  'M0 -5 C-8 -16 -16 -2 0 10 C16 -2 8 -16 0 -5Z',
  'M-9 1 Q-7 -12 5 -8 Q12 -6 6 6 Q0 12 -8 6Z',
  'M-9 -2 Q-9 -8 -3 -8 H3 Q9 -8 9 -2 V3 Q9 9 3 9 H-3 Q-9 9 -9 3Z',
  'M-10 0 Q0 -15 10 0 Q0 16 -10 0Z',
  'M0 -11 C3 -7 9 -2 8 3 C6 12 -6 12 -8 3 Q-9 -2 0 -11Z',
  'M-8 -5 Q-5 -10 0 -7 Q5 -10 8 -5 Q13 8 0 9 Q-13 8 -8 -5Z',
  'M-10 2 Q0 -15 10 2 Q9 9 0 8 Q-9 9 -10 2Z',
  'M-9 -7 Q0 -3 8 -9 Q12 8 0 9 Q-10 9 -9 -7Z',
  'M0 -11 L4 -6 L11 -4 L7 2 L7 9 L0 7 L-7 9 L-7 2 L-11 -4 L-4 -6Z',
];
const smiles = [
  'M-8 0 Q0 9 8 0',
  'M-5 0 Q0 10 5 0',
  'M-9 -1 Q-5 6 0 1 Q5 6 9 -1',
  'M-8 1 Q3 7 7 -3',
  'M-6 -2 C-6 6 6 6 6 -2',
  'M-10 -1 Q0 5 10 -1',
  'M-7 -1 Q-3 8 0 0 Q3 8 7 -1',
  'M-4 0 Q0 5 4 0',
  'M-7 -3 Q-3 6 8 0',
  'M-9 -2 L-6 1 Q0 6 6 1 L9 -2',
];
export const faceCount = eyes.length * smiles.length;
export function dailyFace(day: string, seed: number) {
  const index = pick(
    faceCount,
    seed ^ 0x504950,
    Date.parse(day + 'T00:00:00Z') / 86400000,
  );
  return {
    eye: eyes[index % eyes.length],
    smile: smiles[Math.floor(index / eyes.length)],
  };
}
