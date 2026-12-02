const TEAM_CLASH_SW_VERSION = 'team-clash-pwa-v3';
const OFFLINE_CACHE = TEAM_CLASH_SW_VERSION + '-offline';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('team-clash-pwa-') && key !== OFFLINE_CACHE)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cache = await caches.open(OFFLINE_CACHE);
      return (await cache.match(OFFLINE_URL)) || Response.error();
    }),
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = {title: 'Team Clash', body: event.data.text()};
  }

  payload = payload && typeof payload === 'object' ? payload : {};
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Team Clash';
  const url = safeNotificationUrl(payload.url);

  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof payload.body === 'string' ? payload.body : '',
      icon: '/pwa/team-clash-app-icon.svg',
      badge: '/pwa/team-clash-app-icon.svg',
      tag: typeof payload.tag === 'string' && payload.tag ? payload.tag : undefined,
      data: {url},
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = safeNotificationUrl(event.notification?.data?.url);

  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((clients) => {
      for (const client of clients) {
        if ('focus' in client && new URL(client.url).origin === self.location.origin) {
          return Promise.resolve(client.navigate?.(targetUrl)).then(navigated => (navigated || client).focus()).catch(() => self.clients.openWindow(targetUrl));
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});

function safeNotificationUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin ? url.pathname + url.search + url.hash : '/';
  } catch { return '/'; }
}
