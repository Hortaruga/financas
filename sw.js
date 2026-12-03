// Cache do app para funcionar offline. Ao mudar arquivos, aumente a versão.
const CACHE = 'financas-v11';
const ARQUIVOS = ['./', './index.html', './firebase-config.js', './voz.js', './privacidade.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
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

// Lembretes: mensagens enviadas pelo Firebase Cloud Messaging.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { data: { body: e.data && e.data.text() } }; }
  const n = d.notification || {}, x = d.data || {};
  const titulo = x.title || n.title || 'Controle financeiro';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: x.body || n.body || 'Você tem contas para pagar.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: x.tag || 'vencimentos',
    renotify: true,
    data: { url: x.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.focus(); return w.navigate ? w.navigate(alvo).catch(() => {}) : null; }
    return self.clients.openWindow(alvo);
  }));
});
