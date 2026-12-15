const hints = new Set([
  'Quiet delivery',
  'Reminders blocked',
  'Sound off',
  'Vibration off',
]);

export function supportReport(
  version: string,
  platform: string,
  allowed: boolean | null,
  hint: string,
) {
  return [
    'Sipp ' + version + ' · ' + platform,
    'Notifications: ' + (allowed === null ? 'Unknown' : allowed ? 'Allowed' : 'Off'),
    'Alert check: ' + (hints.has(hint) ? hint : 'No specific warning'),
  ].join('\n');
}
