import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * A visitor who has an earlier version in the cache of the browser opens the site after a new one was deployed. The
 * new version has to appear by itself: nobody should need to know about a forced reload.
 *
 * The scene is opened by the address the map links to. With a query the service worker does not know the address and
 * asks the server, so such an address would not show the problem.
 */

const DIST = join(process.cwd(), 'dist');
const OLD_TITLE = 'Earlier version';
const SCENE_TITLE = /Saray odası/;
const APP_TITLE = 'History Journeys';
/** The first visit stores the whole application, and a busy test machine takes its time for that. */
const INSTALL_TIMEOUT = 120_000;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
};

/** What an earlier version answered for a path; null when it answered the same as the build does now. */
type EarlierVersion = (path: string, current: string) => string | null;

/** Every page of the earlier version has another title, and the service worker knows it by another revision. */
function renamePages(path: string, current: string): string | null {
  if (path.endsWith('.html')) return current.replace(/<title>.*<\/title>/, `<title>${OLD_TITLE}</title>`);
  if (path === '/sw.js') return current.replace(/(url:"(?:index|sahne)\.html",revision:")[^"]*/g, '$1earlier');
  return null;
}

/** The versions that were live before this was solved: the scene had no part in it, nor had the service worker. */
function beforeTheSolution(path: string, current: string): string | null {
  const renamed = renamePages(path, current);
  if (path === '/sahne.html') return renamed?.replace(/<script[^>]*><\/script>/g, '') ?? null;
  if (path === '/sw.js') return renamed?.replace(/(?:self\.)?importScripts\("sw-[^"]*"\)/, 'void 0') ?? null;
  return renamed;
}

class Site {
  private server: Server | null = null;
  private earlier: EarlierVersion | null = null;

  async open(earlier: EarlierVersion): Promise<string> {
    this.earlier = earlier;
    this.server = createServer((request, response) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname;
      this.answer(path === '/' ? '/index.html' : path).then(
        (body) => response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? (path === '/' ? TYPES['.html'] : 'application/octet-stream'), 'Cache-Control': 'no-cache' }).end(body),
        () => response.writeHead(404).end(),
      );
    });
    await new Promise<void>((resolve) => this.server?.listen(0, 'localhost', resolve));
    return `http://localhost:${(this.server.address() as AddressInfo).port}/`;
  }

  deployNewVersion(): void {
    this.earlier = null;
  }

  close(): void {
    this.server?.closeAllConnections();
    this.server?.close();
  }

  private async answer(path: string): Promise<Buffer | string> {
    const body = await readFile(join(DIST, normalize(path)));
    return this.earlier?.(path, body.toString('utf8')) ?? body;
  }
}

/** The visit that fills the cache of the browser with the version that is live now. */
async function visitOnce(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', undefined, { timeout: INSTALL_TIMEOUT });
  await page.goto('about:blank');
}

test.describe('A new version was deployed since the last visit', () => {
  test.skip(({ isMobile }) => isMobile, 'The size of the screen makes no difference here.');
  test.setTimeout(2 * INSTALL_TIMEOUT + 60_000);
  const site = new Site();
  test.afterEach(() => site.close());

  test('the scene shows it without a forced reload, also over a version from before this was solved', async ({ page }) => {
    const url = await site.open(beforeTheSolution);
    await visitOnce(page, url);
    site.deployNewVersion();

    await page.goto(`${url}sahne.html`);
    await expect(page).toHaveTitle(SCENE_TITLE, { timeout: INSTALL_TIMEOUT });
  });

  test('the scene does not start the earlier version while the new one is on its way', async ({ page }) => {
    const url = await site.open(renamePages);
    await visitOnce(page, url);
    site.deployNewVersion();

    const started: string[] = [];
    await page.exposeFunction('sceneStarted', (title: string) => started.push(title));
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector('#scene-root canvas')) return;
        observer.disconnect();
        void (window as unknown as { sceneStarted: (title: string) => void }).sceneStarted(document.title);
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(`${url}sahne.html`);
    await expect(page).toHaveTitle(SCENE_TITLE, { timeout: INSTALL_TIMEOUT });
    await expect.poll(() => started.length, { timeout: INSTALL_TIMEOUT }).toBeGreaterThan(0);
    expect(started.filter((title) => title === OLD_TITLE)).toEqual([]);
  });

  test('the map shows it without a forced reload', async ({ page }) => {
    const url = await site.open(renamePages);
    await visitOnce(page, url);
    site.deployNewVersion();

    await page.goto(url);
    await expect(page).toHaveTitle(APP_TITLE, { timeout: INSTALL_TIMEOUT });
  });

  test('the first visit is not interrupted: there is nothing older to replace', async ({ page }) => {
    const url = await site.open(() => null);
    let loads = 0;
    page.on('load', () => (loads += 1));
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', undefined, { timeout: INSTALL_TIMEOUT });
    await page.goto(`${url}sahne.html?shot=list`);
    await page.waitForFunction(() => 'sceneShots' in window);
    expect(loads).toBe(2);
  });
});
