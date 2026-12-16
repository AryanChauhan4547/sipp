const minute = 60000;
export function subscriptionOf(value) {
  const { endpoint, keys } = value ?? {};
  if (
    typeof endpoint !== 'string' ||
    endpoint.length > 2048 ||
    !/^https:\/\/(?:web\.push\.apple\.com\/|fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[\w\-.:/%=]+$/.test(
      endpoint,
    ) ||
    !/^[\w-]{87}$/.test(keys?.p256dh) ||
    !/^[\w-]{22}$/.test(keys?.auth)
  )
    throw Error('Invalid subscription');
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}
export function scheduleOf(input, now) {
  const { interval, quietStart, quietEnd, zone, resume } = input;
  if (
    ![30, 45, 60, 90, 120].includes(interval) ||
    ![quietStart, quietEnd].every(
      (n) => Number.isInteger(n) && n >= 0 && n < 1440,
    ) ||
    typeof zone !== 'string' ||
    zone.length > 64 ||
    !Number.isSafeInteger(resume) ||
    resume < 0 ||
    resume > now + 26 * 3600000
  )
    throw Error('Invalid schedule');
  new Intl.DateTimeFormat('en', { timeZone: zone });
  return { interval, quietStart, quietEnd, zone, resume };
}
export function outsideQuietHours(
  time,
  { quietStart: start, quietEnd: end, zone },
) {
  if (start === end) return time;
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  // Recheck the local clock after crossing a daylight-saving boundary.
  for (let i = 0; i < 4; i++) {
    const [h, m] = clock.format(time).split(':').map(Number);
    const now = h * 60 + m;
    if (start < end ? now < start || now >= end : now < start && now >= end)
      return time;
    time = (Math.floor(time / minute) + ((end - now + 1440) % 1440)) * minute;
  }
  return time + 60 * minute;
}
export function nextTime(now, settings) {
  return outsideQuietHours(
    Math.max(now + settings.interval * minute, settings.resume),
    settings,
  );
}
