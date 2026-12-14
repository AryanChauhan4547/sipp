// Garden stories are local visual effects. They never change the measured forecast.
const stories = {
  Daily: [
    ['Blossom breeze', 'Spring'],
    ['Silver mist', 'Fog'],
    ['Sun shower', 'Drizzle'],
    ['Amber leaves', 'Autumn'],
    ['Dancing wind', 'Wind'],
  ],
  Weekly: [
    ['Rainbow rain', 'Rain'],
    ['Snow globe', 'Snow'],
    ['Whirling petals', 'Spring'],
    ['Golden gusts', 'Autumn'],
  ],
  Monthly: [
    ['Aurora snowfall', 'Snow'],
    ['Midnight meteors', 'Clear'],
    ['Storm to starlight', 'Thunderstorm'],
    ['Moonlit lanterns', 'Wind'],
  ],
} as const;
type Tier = keyof typeof stories;
function mix(seed: number, period: number, salt: number) {
  let x = seed ^ Math.imul(period, 0x9e3779b1) ^ salt;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function gardenEvent(now: Date, seed: number) {
  const y = now.getFullYear(),
    m = now.getMonth(),
    day = now.getDate();
  const ordinal = Date.UTC(y, m, day) / 86400000;
  const week = Math.floor((ordinal - 4) / 7);
  const month = y * 12 + m;
  const minute = now.getHours() * 60 + now.getMinutes();
  function active(
    tier: Tier,
    period: number,
    startHour: number,
    duration: number,
  ) {
    const start = startHour * 60;
    if (minute < start || minute >= start + duration * 60) return null;
    const options = stories[tier];
    // Separate adjacent periods into even/odd pools to avoid consecutive repeats.
    const parity = (period ^ seed) & 1;
    const [name, effect] =
      options[
        parity +
          2 * (mix(seed, period, 93) % Math.ceil((options.length - parity) / 2))
      ];
    const fraction = (minute - start) / (duration * 60);
    const stage =
      fraction < 0.2 ? 'Arrival' : fraction < 0.8 ? 'Peak' : 'Afterglow';
    const dramatic =
      effect === 'Thunderstorm' ||
      effect === 'Wind' ||
      name === 'Midnight meteors';
    const mood =
      stage === 'Afterglow'
        ? 'Content'
        : stage === 'Arrival'
          ? 'Curious'
          : dramatic
            ? 'Startled'
            : effect === 'Snow'
              ? 'Cozy'
              : 'Delighted';
    return { tier, name, effect, stage, mood };
  }
  // Local wall-clock windows don't overlap, including month/week boundaries.
  const monthDay = 1 + (mix(seed, month, 31) % new Date(y, m + 1, 0).getDate());
  if (day === monthDay && minute >= 17 * 60)
    return active('Monthly', month, 17 + (mix(seed, month, 32) % 2), 5);
  if ((now.getDay() + 6) % 7 === mix(seed, week, 7) % 7 && minute >= 12 * 60)
    return active('Weekly', week, 12 + (mix(seed, week, 8) % 3), 3);
  return active('Daily', ordinal, 7 + (mix(seed, ordinal, 24) % 4), 2);
}
export type GardenEvent = ReturnType<typeof gardenEvent>;
