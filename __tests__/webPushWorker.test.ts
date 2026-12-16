import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('every incoming reminder displays a fixed alert and opens only Sipp', async () => {
  const scope = 'https://aryanchauhan4547.github.io/sipp/';
  type Event = {
    waitUntil: (promise: Promise<unknown>) => void;
    notification?: { close: () => void };
  };
  const handlers = new Map<string, (event: Event) => void>();
  const showNotification = jest.fn(async () => {});
  const focus = jest.fn(),
    openWindow = jest.fn();
  const clients = {
    matchAll: jest.fn(async () => [{ url: scope + 'garden', focus }]),
    openWindow,
  };
  const self = {
    registration: { scope, showNotification },
    clients,
    addEventListener: (name: string, listener: (event: Event) => void) =>
      handlers.set(name, listener),
  };
  runInNewContext(readFileSync('web/offline.js', 'utf8'), { self, URL });
  let work: Promise<unknown> = Promise.resolve();
  const waitUntil = (promise: Promise<unknown>) => {
    work = promise;
  };
  handlers.get('push')!({ waitUntil });
  await work;
  expect(showNotification).toHaveBeenCalledWith(
    'Sipp',
    expect.objectContaining({ tag: 'sipp-reminder' }),
  );
  const notification = { close: jest.fn() };
  handlers.get('notificationclick')!({ waitUntil, notification });
  await work;
  expect(focus).toHaveBeenCalled();
  clients.matchAll.mockResolvedValue([]);
  handlers.get('notificationclick')!({ waitUntil, notification });
  await work;
  expect(openWindow).toHaveBeenCalledWith(scope);
});
