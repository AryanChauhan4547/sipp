import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { buildPushPayload } from '@block65/webcrypto-web-push';
import { nextTime, scheduleOf, subscriptionOf } from './schedule.mjs';

const plan = {
  zone: 'Asia/Kolkata',
  quietStart: 1320,
  quietEnd: 420,
  interval: 60,
  resume: 0,
};
const at = (time) => Date.parse('2026-12-' + time + ':00+05:30');
function pair() {
  const { x, y, d } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  }).privateKey.export({ format: 'jwk' });
  return {
    privateKey: d,
    publicKey: Buffer.concat([
      Buffer.of(4),
      Buffer.from(x, 'base64url'),
      Buffer.from(y, 'base64url'),
    ]).toString('base64url'),
  };
}
const subscription = {
  endpoint:
    'https://web.push.apple.com/Q' + randomBytes(48).toString('base64url'),
  keys: {
    p256dh: pair().publicKey,
    auth: randomBytes(16).toString('base64url'),
  },
};
test('honors local quiet hours, next-day goal pause and awake hours', () => {
  assert.equal(nextTime(at('16T21:00'), plan), at('17T07:00'));
  assert.equal(nextTime(at('16T14:00'), plan), at('16T15:00'));
  assert.equal(
    nextTime(at('16T14:00'), { ...plan, resume: at('17T00:00') }),
    at('17T07:00'),
  );
  assert.throws(() => scheduleOf({ ...plan, interval: 1 }, Date.now()));
});
test('only recognized HTTPS browser endpoints with valid keys', () => {
  for (const endpoint of [
    'http://localhost',
    'https://web.push.apple.com.other.invalid/path',
    'https://web.push.apple.com@other.invalid/',
  ])
    assert.throws(() => subscriptionOf({ ...subscription, endpoint }));
  assert.throws(() => subscriptionOf({ ...subscription, keys: {} }));
});
test('produces an encrypted web push packet locally without sending it', async () => {
  const packet = await buildPushPayload(
    { data: 'sip' },
    subscriptionOf(subscription),
    { ...pair(), subject: 'https://aryanchauhan4547.github.io/sipp/' },
  );
  assert.equal(packet.headers['content-encoding'], 'aes128gcm');
  assert.match(packet.headers.authorization, /^vapid /);
  assert.ok(packet.body.byteLength > 60);
});
if (process.env.LOCAL_SIPP_TEST === '1')
  test('local worker rejects foreign origins and creates, updates and cancels alarms', async () => {
    const url = 'http://127.0.0.1:8792/';
    const submit = (action, origin = 'http://127.0.0.1:8132') =>
      fetch(url, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, subscription, ...plan }),
      });
    assert.equal((await submit('start', 'https://other.invalid')).status, 403);
    try {
      for (const action of ['start', 'refresh'])
        assert.equal((await submit(action)).status, 204);
    } finally {
      assert.equal((await submit('stop')).status, 204);
    }
  });
