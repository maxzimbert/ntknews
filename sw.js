// NTK service worker. It exists for the morning alert and nothing else.
//
// Deliberately no fetch handler and no cache: the digest must always be
// today's, and an offline copy of yesterday's edition would break the one
// thing the product promises. Served from the site root so its scope
// covers /today, /digest, /backstory and /me (the app's four addresses).

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {}
  var title = data.title || 'Today’s digest is out';
  // iPhone revokes a subscription whose push does not show a notification,
  // so one is always shown, even for an empty or unreadable payload.
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.tag || 'ntk-edition',   // replaces an unread earlier alert; never piles up
    renotify: false,
    icon: '/icons/ntk-192.png',
    badge: '/icons/ntk-badge-96.png',
    data: { url: data.url || '/digest?src=alert' }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = new URL((event.notification.data && event.notification.data.url) || '/digest', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if ('focus' in c) { return c.navigate ? c.navigate(url).then(function (w) { return (w || c).focus(); }) : c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});

// The browser can replace a subscription on its own (key rotation, an
// expired endpoint). Re-subscribe and tell the server, so the reader keeps
// getting alerts without doing anything. The app also re-checks each day it
// is opened, which catches the cases where this event never fires (iPhone).
self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil(fetch('/.netlify/functions/push?mode=key').then(function (r) { return r.json(); })
    .then(function (k) {
      return self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(k.key) });
    })
    .then(function (sub) {
      return fetch('/.netlify/functions/push?mode=subscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() })
      });
    }).catch(function () {}));
});

function urlB64(s) {
  var pad = '='.repeat((4 - s.length % 4) % 4);
  var raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  var out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
