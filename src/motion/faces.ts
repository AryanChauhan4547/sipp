import { pick } from './deck';

// All silhouettes use the same soft contour so the expression always reads first.
const eyes = [
  [6, 7],
  [6.5, 8.5],
  [7, 7],
  [7.5, 8],
  [8, 8.5],
  [6, 8],
  [7, 9],
  [7.5, 7],
  [8, 7.5],
  [6.5, 6.5],
  [7, 8],
  [7.5, 9],
];
const smiles = [
  [5, 6],
  [6, 6],
  [7, 7],
  [6, 8],
  [5, 7],
  [7, 6],
  [6, 7],
  [8, 7],
  [7, 8],
  [8, 8],
];
export const faceCount = eyes.length * smiles.length;
export function dailyFace(day: string, seed: number) {
  const index = pick(
    faceCount,
    seed ^ 0x504950,
    Date.parse(day + 'T00:00:00Z') / 86400000,
  );
  const [rx, ry] = eyes[index % eyes.length];
  const [w, d] = smiles[Math.floor(index / eyes.length)];
  return {
    eye: `M0 ${-ry} C${1.36 * rx} ${-ry} ${1.36 * rx} ${ry} 0 ${ry} C${-1.36 * rx} ${ry} ${-1.36 * rx} ${-ry} 0 ${-ry}Z`,
    smile: `M${-w} 0 Q0 ${d} ${w} 0`,
    rx,
    ry,
    w,
    d,
  };
}
