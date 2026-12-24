/** The longest a page waits for the answer whether a newer version exists. */
export const CHECK_LIMIT_MS = 2500;
/** The longest a page waits for a newer version to be downloaded before it starts with the one it has. */
export const INSTALL_LIMIT_MS = 30_000;

type Container = Pick<ServiceWorkerContainer, 'controller' | 'getRegistration'>;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resolves when the installation of `worker` failed. When it succeeds, the service worker loads the page again. */
function installationFailed(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state === 'redundant') resolve();
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

/**
 * Holds the start of a page back while a newer version is on its way.
 *
 * A returning visitor gets the page from the cache, which may be of an earlier version. Asking first means that the
 * earlier version is not shown for a few seconds and then replaced: the page is loaded again behind its loading
 * screen (public/sw-scene-reload.js). Offline, or without a cached version, there is nothing to wait for.
 */
export async function waitForNewerVersion(container: Container | undefined = navigator.serviceWorker, online = navigator.onLine): Promise<void> {
  if (!container?.controller || !online) return;
  const registration = await container.getRegistration().catch(() => undefined);
  if (!registration) return;
  await Promise.race([registration.update().catch(() => undefined), delay(CHECK_LIMIT_MS)]);
  const newer = registration.installing ?? registration.waiting;
  if (newer) await Promise.race([installationFailed(newer), delay(INSTALL_LIMIT_MS)]);
}
