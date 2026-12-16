import { useHydrationStore } from '../store/hydrationStore';

const endpoint = process.env.EXPO_PUBLIC_REMINDER_URL;
const flag = 'sipp.webpush.v1';
const event = 'sipp-push-change';
export function pushActive() {
  return (
    typeof window !== 'undefined' && localStorage.getItem(flag) === 'enabled'
  );
}
export function listenPush(listener: () => void) {
  window.addEventListener(event, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(event, listener);
    window.removeEventListener('storage', listener);
  };
}
function mark(active: boolean) {
  if (active) localStorage.setItem(flag, 'enabled');
  else localStorage.removeItem(flag);
  window.dispatchEvent(new Event(event));
}
export function unavailable() {
  if (typeof window === 'undefined') return 'Open Sipp in a browser.';
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (
    apple &&
    !matchMedia('(display-mode: standalone)').matches &&
    !(navigator as Navigator & { standalone?: boolean }).standalone
  )
    return 'On iOS 16.4 or later, use Safari → Share → Add to Home Screen, then open Sipp from its icon.';
  if (
    !window.isSecureContext ||
    !('serviceWorker' in navigator) ||
    !('Notification' in window) ||
    !('PushManager' in window)
  )
    return 'Web Push requires a supported installed browser app and a secure connection.';
  if (Notification.permission === 'denied')
    return 'Allow notifications for Sipp in system or browser settings.';
  if (!endpoint)
    return 'The reminder server is not connected to this build. Calendar reminders are available.';
  return '';
}
async function registration() {
  const worker = await navigator.serviceWorker.getRegistration();
  if (!worker?.active)
    throw Error('Open Sipp online and reload after installation.');
  return worker;
}
function minutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
async function send(
  action: 'start' | 'refresh' | 'stop',
  sub: PushSubscription,
) {
  if (!endpoint) throw Error('Reminder service unavailable.');
  const state = useHydrationStore.getState(),
    r = state.reminders,
    now = new Date();
  const resume =
    r.autoPauseAtGoal && state.getTodayIntake() >= state.dailyGoalMl
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
      : 0;
  const data =
    action === 'stop'
      ? {}
      : {
          interval: r.intervalMinutes,
          quietStart: r.quietHoursEnabled ? minutes(r.quietHoursStart) : 0,
          quietEnd: r.quietHoursEnabled ? minutes(r.quietHoursEnd) : 0,
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          resume,
        };
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, subscription: sub.toJSON(), ...data }),
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw Error('Could not save the reminder schedule. Please retry.');
}
export async function enablePush() {
  const reason = unavailable();
  if (reason) throw Error(reason);
  if (!useHydrationStore.getState().reminders.enabled)
    throw Error('Turn on Smart Reset Reminders first.');
  if ((await Notification.requestPermission()) !== 'granted')
    throw Error('Notification permission is off.');
  const worker = await registration();
  let sub = await worker.pushManager.getSubscription();
  if (!sub) {
    const response = await fetch(endpoint!, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error('Reminder server unavailable.');
    const { key } = await response.json();
    const bytes = Uint8Array.from(
      atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='),
      (c) => c.charCodeAt(0),
    );
    sub = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytes,
    });
  }
  try {
    await send('start', sub);
    mark(true);
  } catch (err) {
    await sub.unsubscribe().catch(() => false);
    throw err;
  }
}
export async function disablePush() {
  mark(false);
  const worker = await registration();
  const sub = await worker.pushManager.getSubscription();
  if (!sub) return;
  const stopped = await send('stop', sub).then(
    () => true,
    () => false,
  );
  const revoked = await sub.unsubscribe().catch(() => false);
  if (!stopped && !revoked) {
    mark(true);
    throw Error(
      'Reconnect and retry or block Sipp notifications in system settings.',
    );
  }
}
export async function testPush() {
  const worker = await registration();
  await worker.showNotification('Sipp', {
    body: 'Test alert · Time for a sip',
    tag: 'sipp-test',
  });
}
let queue = Promise.resolve();
let pendingReset = false;
export function syncPush(reset: boolean) {
  pendingReset ||= reset;
  queue = queue
    .then(async () => {
      if (!pushActive()) return;
      if (
        !useHydrationStore.getState().reminders.enabled ||
        Notification.permission !== 'granted'
      ) {
        await disablePush();
        return;
      }
      const worker = await registration();
      const sub = await worker.pushManager.getSubscription();
      if (!sub) {
        mark(false);
        return;
      }
      await send(pendingReset ? 'start' : 'refresh', sub);
      pendingReset = false;
    })
    .catch(() => {});
  return queue;
}
