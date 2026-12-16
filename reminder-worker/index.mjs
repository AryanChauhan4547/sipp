import { DurableObject } from 'cloudflare:workers';
import { buildPushPayload } from '@block65/webcrypto-web-push';
import {
  nextTime,
  outsideQuietHours,
  scheduleOf,
  subscriptionOf,
} from './schedule.mjs';

const lifetime = 30 * 86400000;
export class Reminder extends DurableObject {
  async remove() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async update(subscription, settings, reset) {
    const store = this.ctx.storage;
    const old = await store.get('plan');
    const now = Date.now();
    const next =
      !reset &&
      old?.next > now &&
      JSON.stringify(settings) === JSON.stringify(old.settings)
        ? old.next
        : nextTime(now, settings);
    await store.put('plan', {
      subscription,
      settings,
      next,
      expires: now + lifetime,
    });
    await store.setAlarm(next);
  }
  async alarm() {
    const store = this.ctx.storage;
    const plan = await store.get('plan');
    if (!plan) return;
    const now = Date.now();
    if (now >= plan.expires) return this.remove();
    const due = outsideQuietHours(Math.max(now, plan.next), plan.settings);
    if (due > now) return store.setAlarm(due);
    // Reserve the next slot before network I/O so retries cannot duplicate a reminder.
    plan.next = nextTime(now, plan.settings);
    await store.put('plan', plan);
    await store.setAlarm(plan.next);
    let response;
    try {
      const message = await buildPushPayload(
        {
          data: 'sip',
          options: { ttl: 120, urgency: 'normal', topic: 'sipp' },
        },
        plan.subscription,
        {
          subject: 'mailto:chauhanaryan815@gmail.com',
          publicKey: this.env.VAPID_PUBLIC_KEY,
          privateKey: this.env.VAPID_PRIVATE_KEY,
        },
      );
      response = await fetch(plan.subscription.endpoint, {
        ...message,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return;
    }
    if (response.status === 410 || response.status === 404) {
      const latest = await store.get('plan');
      if (latest?.subscription.endpoint === plan.subscription.endpoint)
        await this.remove();
    }
  }
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin !== env.APP_ORIGIN) return new Response(null, { status: 403 });
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    };
    const result = (status) => new Response(null, { status, headers });
    if (request.method === 'OPTIONS') return result(204);
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return result(503);
    if (request.method === 'GET')
      return Response.json({ key: env.VAPID_PUBLIC_KEY }, { headers });
    if (
      request.method !== 'POST' ||
      request.headers.get('Content-Type') !== 'application/json'
    )
      return result(405);
    if (Number(request.headers.get('Content-Length') ?? Infinity) > 4096)
      return result(413);
    try {
      const body = await request.json();
      const subscription = subscriptionOf(body.subscription);
      const action = body.action;
      if (!['stop', 'start', 'refresh'].includes(action)) return result(400);
      const plan = action === 'stop' ? null : scheduleOf(body, Date.now());
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(subscription)),
      );
      const key = Array.from(new Uint8Array(digest), (n) =>
        n.toString(16).padStart(2, '0'),
      ).join('');
      const stub = env.REMINDERS.getByName(key);
      if (!plan) await stub.remove();
      else await stub.update(subscription, plan, action === 'start');
      return result(204);
    } catch {
      return result(400);
    }
  },
};
