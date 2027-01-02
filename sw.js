/* Offline play. The game is one file: it starts from the cache at once, and the next version is fetched behind it. */
const NAME = 'era-xi';
const VERSION = `${NAME}-5d2c0c1ea3aa`;
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));

// Other games may live on the same address: only our own old versions are removed.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(`${NAME}-`) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  const scope = new URL('./', self.location.href);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const home = url.pathname === scope.pathname || url.pathname === `${scope.pathname}index.html`;
  e.respondWith(caches.open(VERSION).then((c) => c.match(home ? './' : request, { ignoreSearch: true })).then((hit) => hit || fetch(request)));
});
