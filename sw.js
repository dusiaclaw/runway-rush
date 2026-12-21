// Offline cache for Runway Rush. A new version.js makes the browser install a
// new worker; it waits until the player taps "Update now" in Settings.
importScripts('version.js');
const CACHE = 'runway-rush-' + self.RR_VERSION;
const SPRITES = ['jet_red', 'heavy_red', 'prop_yellow', 'seaplane_yellow', 'heli_blue', 'jet_orange', 'prop_orange', 'cloud_s', 'cloud_m', 'cloud_l',
  'smoke_1', 'smoke_2', 'smoke_3', 'ring_warn', 'warning', 'sparkle', 'confetti'];
const FILES = ['./', 'index.html', 'version.js', 'js/game.js', 'js/ground.js', 'manifest.webmanifest', 'assets/bg-sunny.jpg', 'assets/bg-snow.jpg', 'assets/bg-twin.jpg', 'assets/bg-cross.jpg', 'assets/bg-desert.jpg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png', 'icons/apple-touch-icon.png',
  ...SPRITES.map(n => `assets/sprites/${n}.png`)];

// cache: 'reload' skips the browser's HTTP cache, so a new version never stores old files.
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('runway-rush-') && k !== CACHE && k !== CACHE + '-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Fonts: keep a copy so the game looks right offline.
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(CACHE + '-fonts').then(c => c.match(req).then(hit => hit || fetch(req).then(r => { c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(caches.match('index.html').then(hit => hit || fetch(req))); return; }
  // The update check always goes to the network; ?v= on scripts is ignored for the cache.
  if (url.searchParams.has('check')) return;
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req)));
});
