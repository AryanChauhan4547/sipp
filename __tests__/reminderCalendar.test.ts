import { reminderCalendar } from '../src/utils/reminderCalendar';

const settings = {
  enabled: true,
  intervalMinutes: 60,
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  autoPauseAtGoal: true,
};
test('calendar uses local hours, rolls dates and never embeds logs', () => {
  const file = reminderCalendar(settings, new Date(2026, 11, 31, 12));
  expect(file.match(/BEGIN:VALARM/g)).toHaveLength(15);
  expect(file).toContain('DTSTART:20270101T070000');
  expect(file).toContain('DTSTART:20261231T210000');
  expect(file).not.toMatch(/T220000|EMAIL|ATTACH/);
  expect(() => reminderCalendar({ ...settings, enabled: false })).toThrow();
});
test('overnight shifts skip daytime sleep', () => {
  const file = reminderCalendar({
    ...settings,
    quietHoursEnd: '22:00',
    quietHoursStart: '06:00',
  });
  expect(file.match(/RRULE:FREQ=DAILY/g)).toHaveLength(8);
});
