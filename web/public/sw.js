// Service worker da Thinking: deixa o app abrir offline e acelera arquivos estáticos.
// Nunca guarda respostas da API nem páginas com dados da conta.
const VERSION = 'tk-v3';
const SHELL = ['/offline', '/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];
const CEREBROS = ['/', '/cerebros', ...['estilo.css', 'ingles.js', 'motor.js', 'treina.js', 'desenho.js', 'vida.js', 'exporta.js', 'app.js', 'mundos.js', 'comunidade.js', 'dados.js', 'capa.js', 'cena.js', 'lib/three.module.min.js', 'lib/three.core.min.js', 'neuronio.webp', 'rede.webp', 'camadas.webp', 'fontes/fraunces-latin-opsz-normal.woff2', 'fontes/hanken-grotesk-latin-wght-normal.woff2', 'fontes/jetbrains-mono-latin-wght-normal.woff2'].map((f) => '/cerebros/' + f)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).then(() => c.addAll(CEREBROS).catch(() => {}))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  // Arquivos com hash no nome: cache primeiro.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.endsWith('.woff2')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Cérebros: funcionam sem internet. Primeiro a rede, depois a cópia guardada.
  if (url.pathname === '/' || url.pathname === '/cerebros' || url.pathname.startsWith('/cerebros/')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => caches.match(url.pathname).then((hit) => hit || caches.match('/offline'))),
    );
    return;
  }

  // Páginas: sempre da rede; sem rede, a tela offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline')));
  }
});
