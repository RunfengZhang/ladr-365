'use strict';

// Generated alongside the public, self-contained index.html.
const expected = 'ac3d4f8ec7c4fb81bbf6af3a95ca099e6cdf4f05c177d942cbae6b356316fce3';
const scope = new URL(self.registration.scope);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(scope.hostname);
const paired = scope.origin === 'http://127.0.0.1:5173' || scope.origin === 'https://ladr-365-go.fengchuimuhua0786950.chatgpt.site';
const allowed = paired ? scope.pathname==='/' : scope.origin === 'https://runfengzhang.github.io'
  ? scope.pathname === '/ladr-365/'
  : local && ['/', '/ladr-365/'].includes(scope.pathname);
const index = new URL(paired?(local?'study.html':'study'):'index.html', scope);
const prefix = 'ladr-365:public:' + scope.href + ':';
const version = prefix + expected;
const digestPattern = /^[0-9a-f]{64}$/;
if (!allowed || !digestPattern.test(expected) || self.location.href !== new URL('sw.js', scope).href) {
  throw new Error('Unexpected planner scope or version');
}

function isPlanner(url) {
  const target = new URL(url);
  return target.origin === scope.origin &&
    (target.pathname === scope.pathname || target.pathname === index.pathname || (paired && target.pathname === '/study'));
}

async function cachedPage() {
  return caches.match(index.href, {cacheName: version, ignoreVary: true});
}

async function download() {
  // Always fetch the fixed public URL. Never persist a request from a visitor.
  const response = await fetch(index.href, {
    method: 'GET', credentials: 'omit', redirect: 'error', cache: 'reload',
    mode: 'same-origin', referrerPolicy: 'no-referrer'
  });
  if (response.status !== 200 || !isPlanner(response.url) || response.redirected ||
      !/^text\/html(?:\s*;|$)/i.test(response.headers.get('Content-Type') || '')) {
    throw new Error('Unexpected index response');
  }
  const bytes = await response.clone().arrayBuffer();
  const matches = async data => {
    const d = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join('') === expected;
  };
  if (!await matches(bytes)) {
    // The hosting edge may append a variable script before </body>. Verify
    // all planner bytes independently and retain the original response.
    if (!paired) throw new Error('Planner version mismatch');
    const end = '</body></html>\n';
    const html = new TextDecoder().decode(bytes);
    const marker = '<!-- planner-content-end -->';
    const last = html.lastIndexOf(marker);
    if (last < 0 || !html.endsWith(end) || html.length - last > 16384 ||
        !await matches(new TextEncoder().encode(html.slice(0, last + marker.length) + end))) {
      throw new Error('Planner version mismatch');
    }
  }
  const cache = await caches.open(version);
  await cache.put(index.href, response);
}

let pending;
function ensurePage() {
  if (!pending) {
    pending = download().finally(() => { pending = undefined; });
  }
  return pending;
}

self.addEventListener('install', event => {
  event.waitUntil(ensurePage().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (!await cachedPage()) await ensurePage();
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== version && key.startsWith(prefix) &&
      digestPattern.test(key.slice(prefix.length))).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate' || !isPlanner(request.url)) return;
  event.respondWith((async () => {
    try {
      const saved = await cachedPage();
      if (saved) return saved;
      await ensurePage();
      const restored = await cachedPage();
      if (restored) return restored;
    } catch (_) {
      // A rolling deployment or a full cache must not block online navigation.
    }
    return fetch(request);
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'ladr-365:offline' || !event.ports[0] ||
      !event.source || !isPlanner(event.source.url)) return;
  event.waitUntil((async () => {
    let ready = false;
    try {
      if (!await cachedPage()) await ensurePage();
      ready = Boolean(await cachedPage());
    } catch (_) {}
    event.ports[0].postMessage(ready);
  })());
});
