// Styna: свіжий код після кожного оновлення і робота без мережі на обʼєкті.
// Код застосунку беремо з мережі (з перевіркою, чи змінився), а без мережі — з кешу.
// Бібліотеки й шрифти беремо з кешу: вони змінюються лише разом з версією.
const CACHE = 'styna-v1';
const STATIC = /\/(vendor|assets)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase, мапа, Telegram — без кешу
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (STATIC.test(url.pathname)) {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
