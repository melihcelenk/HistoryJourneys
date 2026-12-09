import { registerSW } from 'virtual:pwa-register';

/** How often an open application asks the server whether a newer version was deployed. */
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Registers the service worker so that a deployed version replaces the cached one without a second visit.
 *
 * The service worker answers the first load from its cache and installs a newer version in the background. In
 * auto-update mode the new worker takes over at once and this registration reloads the page when it does, so the
 * visitor sees the new version a moment after opening the application instead of on the next visit. An installed
 * application brought back from the background does not navigate, so it checks for an update whenever it becomes
 * visible again, and periodically while it stays open.
 */
export function keepApplicationUpToDate(): void {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const checkForUpdate = () => {
        // Offline, or the server unreachable: the cached version keeps running and the next check tries again.
        if (navigator.onLine) registration.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
      setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    },
  });
}
