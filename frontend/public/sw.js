// Service worker for admin phone push notifications.
// This file must stay at the site root (/sw.js) so it controls the whole origin.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload;
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || 'New resort enquiry';
  const options = {
    body: payload.body || 'A customer submitted a new enquiry. Open the admin panel for details.',
    icon: '/favicon-192x192.png',
    badge: '/favicon-96x96.png',
    tag: payload.timestamp ? `anr-enquiry-${payload.timestamp}` : 'anr-enquiry',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: payload.url || '/admin'
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/admin', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === target && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(target);
      }
      return undefined;
    })
  );
});
