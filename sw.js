// Cache do app para funcionar offline. Ao mudar arquivos, aumente a versão.
const CACHE = 'financas-v4';
const ARQUIVOS = ['./', './index.html', './firebase-config.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
// Bibliotecas e fontes externas que podem ficar em cache (nunca as chamadas de dados do Firebase).
const EXTERNOS = ['https://www.gstatic.com/firebasejs/', 'https://fonts.googleapis.com/', 'https://fonts.gstatic.com/'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  const mesmoSite = url.startsWith(self.location.origin);
  if (!mesmoSite && !EXTERNOS.some(p => url.startsWith(p))) return; // Firebase, login etc.: direto na rede
  // Arquivos do app: rede primeiro (pega atualizações), cache se estiver offline.
  if (mesmoSite) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req.mode === 'navigate' ? './index.html' : req, c)); }
      return r;
    }).catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true })));
    return;
  }
  // Bibliotecas e fontes: cache primeiro.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); }
    return r;
  })));
});
