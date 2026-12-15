import { gardenEvent } from '../src/garden/events';

test('each day gets a daily scene and a special, with seven different specials per Monday week', () => {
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
  expect(hours.Weekly).toBe(366 * 3);
  expect(events.size).toBe(days + 12 + Math.ceil(days / 7));
  for (const [key, names] of events)
    expect(names.size).toBe(
      key.startsWith('Weekly:') ? (key === 'Weekly:52' ? 2 : 7) : 1,
    );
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
test('each story has eight timed stages and all 37 stories appear', () => {
  const phases = new Map<string, Set<string>>();
  for (let i = 0; i < 366; i++)
    for (let minute = 420; minute < 1380; minute += 15) {
      const e = gardenEvent(new Date(2028, 0, i + 1, 0, minute), 345);
      if (!e) continue;
      const set = phases.get(e.name) ?? new Set<string>();
      set.add(e.stage);
      phases.set(e.name, set);
    }
  expect(phases.size).toBe(37);
  for (const stages of phases.values()) expect(stages.size).toBe(8);
});
