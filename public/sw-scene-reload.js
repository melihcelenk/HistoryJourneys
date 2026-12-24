/*
 * Part of the service worker (vite.config.ts, workbox.importScripts): once a new version has taken over, the open
 * pages of the 3D scene are loaded again, so that nobody has to force a reload to see it. The service worker does it
 * and not the page, because the page on the screen may be of an old version that knows nothing of this. The page of
 * the map reloads itself (src/app/serviceWorker.ts).
 */
const SCENE_PAGE = '/sahne.html';
let replacesEarlierVersion = false;

self.addEventListener('install', () => {
  replacesEarlierVersion = self.registration.active !== null;
});

self.addEventListener('activate', (event) => {
  // The first version ever has nothing to replace: the open page is already the newest.
  if (!replacesEarlierVersion) return;
  event.waitUntil(
    self.clients
      .claim()
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((pages) => {
        for (const page of pages) {
          if (!new URL(page.url).pathname.endsWith(SCENE_PAGE)) continue;
          // Not waited for: the page is only answered once this activation is over.
          page.navigate(page.url).catch(() => undefined);
        }
      }),
  );
});
