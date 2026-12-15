import {
  type ReminderSettings,
  validateReminderSettings,
} from '../store/hydrationMath';

function minutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

const pair = (n: number) => String(n).padStart(2, '0');

// Floating local times follow the device clock, including daylight saving changes.
export function reminderCalendar(settings: ReminderSettings, now = new Date()) {
  validateReminderSettings(settings);
  if (!settings.enabled) throw Error('Turn on reminders first.');
  const quiet =
    settings.quietHoursEnabled &&
    settings.quietHoursStart !== settings.quietHoursEnd;
  const wake = quiet ? minutes(settings.quietHoursEnd) : 0;
  const duration = quiet
    ? (minutes(settings.quietHoursStart) - wake + 1440) % 1440
    : 1440;
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sipp//Hydration//EN',
  ];
  for (let offset = 0; offset < duration; offset += settings.intervalMinutes) {
    const slot = (wake + offset) % 1440;
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    if (slot <= now.getHours() * 60 + now.getMinutes())
      day.setDate(day.getDate() + 1);
    const date =
      String(day.getFullYear()) +
      pair(day.getMonth() + 1) +
      pair(day.getDate());
    const time = pair(Math.floor(slot / 60)) + pair(slot % 60);
    lines.push(
      'BEGIN:VEVENT',
      'UID:sipp-' + time + '@aryanchauhan4547.github.io',
      'DTSTAMP:' + stamp,
      'DTSTART:' + date + 'T' + time + '00',
      'DURATION:PT1M',
      'RRULE:FREQ=DAILY',
      'TRANSP:TRANSPARENT',
      'SUMMARY:Sipp · Water break',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Time for a sip',
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}

export function saveCalendar(settings: ReminderSettings) {
  const url = URL.createObjectURL(
    new Blob([reminderCalendar(settings)], {
      type: 'text/calendar;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sipp-reminders.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
