const CACHE = 'brainfeed-v10';
const ASSETS = ['./', 'index.html', 'styles.css', 'cards.js', 'assets.js', 'app.js', 'manifest.webmanifest', 'icons/icon.svg',
  'content/cards-science-space.js', 'content/cards-history-psych.js', 'content/cards-money-body.js', 'content/cards-words-how.js',
  'content/cards-science-space-2.js', 'content/cards-history-psych-2.js', 'content/cards-money-body-2.js', 'content/cards-words-how-2.js',
  'content/cards-psych-body-2.js', 'content/cards-how-space-2.js', 'content/cards-topup.js',
  'content/cards-faith-bible.js', 'content/cards-faith-quran.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
/* Network-first so updates always win; cache is only the offline fallback. */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })
      .then(hit => hit || caches.match('index.html')))
  );
});
