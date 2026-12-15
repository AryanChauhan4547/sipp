import { dailyMotion } from './daily';
import { pick } from './deck';
import { classicFace } from './classicFace';
import { dailyFace } from './faces';

const c = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 16, 17, 18, 19, 20, 23, 24, 26, 27, 29,
  31, 32, 33, 34, 35, 36, 37, 40, 44, 45, 48, 49, 50, 51, 52, 53, 54, 55, 56,
  58, 59, 60, 65, 66, 67, 69, 70, 75, 76, 78, 79, 81, 82, 85, 87, 93, 98, 99,
  100, 102, 105, 108, 110, 111, 112, 113, 115, 117, 119, 120,
];
const numbers = (length: number) => Array.from({ length }, (_, i) => i + 1);
export const selected = [
  ...numbers(30)
    .filter((n) => n !== 13)
    .map((number) => ({ collection: 'N', number })),
  ...c.map((number) => ({ collection: 'C', number })),
  ...numbers(10).map((number) => ({ collection: 'D', number })),
];
export function selectedFace(day: string, seed: number, start: string) {
  const ordinal =
    (Date.parse(day + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) /
    86400000;
  const cycle = Math.floor(ordinal / selected.length);
  const index = ordinal - cycle * selected.length;
  // A fixed first card prevents consecutive repeats when the rest reshuffle.
  const anchor = pick(selected.length, seed, 0);
  const offset = pick(
    selected.length - 1,
    seed ^ Math.imul(cycle, 0x9e3779b1),
    index - 1,
  );
  const { collection, number } =
    selected[index === 0 ? anchor : offset >= anchor ? offset + 1 : offset];
  // C/D IDs were assigned by the preview gallery with a fixed seed and date.
  const date = new Date(Date.UTC(2026, 11, 14 + number))
    .toISOString()
    .slice(0, 10);
  const face = dailyFace(date, 32);
  const radius = 6 + ((number - 1) % 3);
  const identity =
    collection === 'C'
      ? { ...face, ...classicFace(date, 32) }
      : collection === 'N'
        ? {
            ...face,
            rx: radius,
            ry: radius + 1,
            eye: `M0 -${radius + 1}a${radius} ${radius + 1} 0 1 0 .01 0Z`,
            smile: 'M-5 0 Q0 6 5 0',
          }
        : face;
  return { collection, number, identity, motif: dailyMotion(date, 32).motif };
}
