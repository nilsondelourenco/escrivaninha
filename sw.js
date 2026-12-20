// Bonfyre: guarda o programa neste aparelho para ele abrir sem internet.
// Os textos não passam por aqui: ficam no OneDrive e na cópia do aparelho (IndexedDB).
const VERSAO = '11995929082b';
const CACHE = 'bonfyre-' + VERSAO;
const ARQUIVOS = ["./","assets/css/app.css?v=1199592908","assets/fonts/chakra-petch-latin-400-italic.woff2","assets/fonts/chakra-petch-latin-400-normal.woff2","assets/fonts/chakra-petch-latin-700-italic.woff2","assets/fonts/chakra-petch-latin-700-normal.woff2","assets/fonts/courier-prime-latin-400-italic.woff2","assets/fonts/courier-prime-latin-400-normal.woff2","assets/fonts/courier-prime-latin-700-normal.woff2","assets/fonts/eb-garamond-latin-400-italic.woff2","assets/fonts/eb-garamond-latin-400-normal.woff2","assets/fonts/eb-garamond-latin-700-italic.woff2","assets/fonts/eb-garamond-latin-700-normal.woff2","assets/fonts/fondamento-latin-400-italic.woff2","assets/fonts/fondamento-latin-400-normal.woff2","assets/fonts/im-fell-english-latin-400-italic.woff2","assets/fonts/im-fell-english-latin-400-normal.woff2","assets/fonts/im-fell-english-sc-latin-400-normal.woff2","assets/fonts/inter-latin-400-italic.woff2","assets/fonts/inter-latin-400-normal.woff2","assets/fonts/inter-latin-600-normal.woff2","assets/fonts/inter-latin-700-italic.woff2","assets/fonts/inter-latin-700-normal.woff2","assets/fonts/literata-latin-400-italic.woff2","assets/fonts/literata-latin-400-normal.woff2","assets/fonts/literata-latin-700-italic.woff2","assets/fonts/literata-latin-700-normal.woff2","assets/fonts/monoton-latin-400-normal.woff2","assets/fonts/pixelify-sans-latin-400-normal.woff2","assets/fonts/pixelify-sans-latin-700-normal.woff2","assets/fonts/press-start-2p-latin-400-normal.woff2","assets/fonts/share-tech-mono-latin-400-normal.woff2","assets/fonts/special-elite-latin-400-normal.woff2","assets/fonts/vt323-latin-400-normal.woff2","assets/icone-192.png","assets/icone-512.png","assets/icone-apple-180.png","assets/icone-mascara-512.png","assets/icone.svg","assets/js/linguas.js?v=1199592908","assets/js/linguas/en.js?v=1199592908","assets/js/linguas/es.js?v=1199592908","assets/js/linguas/fr.js?v=1199592908","assets/js/linguas/it.js?v=1199592908","assets/js/linguas/de.js?v=1199592908","assets/js/linguas/zh.js?v=1199592908","assets/js/linguas/ja.js?v=1199592908","assets/js/linguas/ru.js?v=1199592908","assets/js/linguas/pt-pt.js?v=1199592908","assets/js/dicas.js?v=1199592908","assets/js/imagens.js?v=1199592908","assets/js/fichas.js?v=1199592908","assets/js/substituir.js?v=1199592908","assets/js/pesquisar.js?v=1199592908","assets/js/revisao.js?v=1199592908","assets/js/exportar.js?v=1199592908","assets/js/formatacao.js?v=1199592908","assets/js/sons.js?v=1199592908","assets/js/tamanho.js?v=1199592908","assets/js/heic2any.min.js?v=1199592908","assets/js/app.js?v=1199592908","assets/texturas/chuva.svg","assets/texturas/cidade-brilho.svg","assets/texturas/cidade.svg","assets/texturas/floresta-pinheiros.svg","assets/texturas/floresta-vagalumes-suaves.svg","assets/texturas/floresta-vagalumes.svg","assets/texturas/madeira.jpg","assets/texturas/mar-brilho.svg","assets/texturas/mar-nuvens.svg","assets/texturas/mar-ondas.svg","assets/texturas/metal.jpg","assets/texturas/papel.jpg","assets/texturas/pergaminho.jpg","assets/texturas/rosa.svg","assets/texturas/tabuas.jpg","assets/texturas/vigia.svg","config.js?v=1199592908","index.html","manifest.webmanifest"];
const PAGINA = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => (k.startsWith('escrivaninha-') || k.startsWith('bonfyre-')) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function comPrazo(req, ms) {
  return new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('A rede demorou demais.')), ms);
    fetch(req).then((r) => { clearTimeout(t); ok(r); }, (e) => { clearTimeout(t); falha(e); });
  });
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return; // OneDrive e Microsoft: direto, sem guardar nada
  if (r.mode === 'navigate') {
    // A página: da internet quando dá (para pegar a versão nova); senão, a guardada.
    e.respondWith((async () => {
      try {
        const res = await comPrazo(r, 4500);
        if (res.ok) (await caches.open(CACHE)).put(PAGINA, res.clone());
        return res;
      } catch {
        return (await caches.match(PAGINA)) || (await caches.match(new URL('./', self.registration.scope).href)) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
    if (res.ok && u.pathname.includes('/assets/')) {
      const copia = res.clone();
      caches.open(CACHE).then((c) => c.put(r, copia));
    }
    return res;
  })));
});
