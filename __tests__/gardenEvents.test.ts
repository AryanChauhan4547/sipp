import { gardenEvent } from '../src/garden/events';

test('each day, Monday week and calendar month has one uninterrupted event of its own', () => {
  const hours = { Daily: 0, Weekly: 0, Monthly: 0 };
  const events = new Map<string, Set<string>>();
  const days = 366;
  for (let i = 0; i < days; i++) {
    const date = new Date(2024, 0, i + 1);
    for (let hour = 0; hour < 24; hour++) {
      date.setHours(hour, 0, 0, 0);
      const story = gardenEvent(date, 448);
      if (!story) continue;
      hours[story.tier]++;
      const key =
        story.tier +
        ':' +
        (story.tier === 'Daily'
          ? i
          : story.tier === 'Weekly'
            ? Math.floor(i / 7)
            : date.getMonth());
      const names = events.get(key) ?? new Set<string>();
      names.add(story.name);
      events.set(key, names);
    }
  }
  expect(hours.Daily).toBe(days * 2);
  expect(hours.Monthly).toBe(12 * 5);
  expect([52 * 3, 53 * 3]).toContain(hours.Weekly);
  expect(events.size).toBe(days + 12 + hours.Weekly / 3);
  expect([...events.values()].every((names) => names.size === 1)).toBe(true);
});
test('reopening preserves the stage and the mood evolves then clears', () => {
  const start = [7, 8, 9, 10].find((h) =>
    gardenEvent(new Date(2026, 11, 14, h), 123),
  )!;
  const at = (minutes: number) =>
    gardenEvent(new Date(2026, 11, 14, start, minutes), 123);
  expect(at(0)?.mood).toBe('Curious');
  expect(at(60)).toEqual(at(61));
  expect(at(60)?.stage).toBe('Peak');
  expect(at(119)?.mood).toBe('Content');
  expect(at(120)?.tier).not.toBe('Daily');
});
