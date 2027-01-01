// Turnuva Merkezi — servis çalışanı: sayfa çevrimdışıyken de açılabilsin diye son sürümü saklar.
// Veriler Firebase'den canlı gelir; burada yalnızca uygulama kabuğu tutulur.
const ONBELLEK = 'turnuva-v19';
const KABUK = ['./', './index.html', './gorseller/icon-192.png', './gorseller/icon-512.png', './gorseller/favicon.png', './gorseller/yayin-logo.svg', './kod/peerjs.min.js', './kod/sahne.js', './kod/sahne.css'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(KABUK)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== ONBELLEK).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // Sayfa: ağ 1 saniyede yanıt verirse güncel sürüm, veremezse saklanan sürüm hemen açılır; yenisi arkadan saklanır, sayfa "Yeni sürüm var" der
    const ag = fetch(r, {cache: 'no-cache'}).then(y => { if (y.status === 200 && !y.redirected) { const k = y.clone(); return caches.open(ONBELLEK).then(c => c.put('./index.html', k)).then(() => y); } return y; });
    e.waitUntil(ag.catch(() => {}));
    e.respondWith(caches.match('./index.html').then(x => !x ? ag : Promise.race([ag.catch(() => x), new Promise(t => setTimeout(() => t(x), 1000))])));
    return;
  }
  // Ötekiler: önce ağ, bağlantı yoksa saklanan
  const ag = /\.html$/.test(new URL(r.url).pathname) ? fetch(r, {cache: 'no-cache'}) : fetch(r);
  e.respondWith(ag.then(y => {
    if (y.status === 200) { const k = y.clone(); caches.open(ONBELLEK).then(c => c.put(r, k)); }
    return y;
  }).catch(() => caches.match(r)));
});
