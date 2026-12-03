// No account pages, API responses, or session-dependent HTML are stored.
// The self-contained offline document works even if installation had no network.
const TEAM_CLASH_SW_VERSION = 'team-clash-pwa-v5';
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#090b0c"><title>Team Clash — Offline</title><style>body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#090b0c;color:#fff;font:16px system-ui,sans-serif}main{box-sizing:border-box;width:100%;max-width:440px;padding:24px;text-align:center}header{color:#e6bd51;font-size:12px;letter-spacing:.12em;font-weight:bold}h1{font-size:32px}p{color:#c6ccca;line-height:1.55}a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;background:#e6bd51;color:#111;border-radius:8px;font-weight:bold;text-decoration:none}a:focus-visible{outline:3px solid white;outline-offset:4px}</style></head><body><main><header>TEAM CLASH</header><h1>You're offline</h1><p>Reconnect to view live schedules, scores, availability and private team updates.</p><p>Your last action may not have reached the server. Check its status when you reconnect.</p><a href="">Retry this page</a><p><a href="/">Return home</a></p></main></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('team-clash-pwa-')).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if(event.request.mode!=='navigate'||event.request.method!=='GET')return;
  if(new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response(OFFLINE_HTML,{
    status:503,
    headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}
  })));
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
      icon: '/pwa/team-clash-app-icon-192.png',
      badge: '/pwa/team-clash-app-icon-192.png',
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
