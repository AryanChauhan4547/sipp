import { supportReport } from '../src/utils/supportReport';

it('shares only the reviewed notification status and recognized warnings', () => {
  expect(supportReport('2.0', 'android', true, 'Sound off')).toBe(
    'Sipp 2.0 · android\nNotifications: Allowed\nAlert check: Sound off',
  );
  expect(supportReport('2.0', 'ios', false, 'private detail')).toBe(
    'Sipp 2.0 · ios\nNotifications: Off\nAlert check: No specific warning',
  );
  expect(supportReport('2.0', 'web', null, '')).toContain('Notifications: Unknown');
});
