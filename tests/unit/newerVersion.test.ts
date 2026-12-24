import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_LIMIT_MS, INSTALL_LIMIT_MS, waitForNewerVersion } from '../../src/app/newerVersion';

class FakeWorker extends EventTarget {
  state = 'installing';
  become(state: string): void {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

interface Setup {
  controlled?: boolean;
  installing?: FakeWorker | null;
  update?: () => Promise<unknown>;
}

function containerWith({ controlled = true, installing = null, update = () => Promise.resolve() }: Setup) {
  const registration = { installing, waiting: null, update: vi.fn(update) };
  const container = { controller: controlled ? {} : null, getRegistration: () => Promise.resolve(registration) };
  return { registration, container: container as unknown as ServiceWorkerContainer };
}

/** Whether the page may start, asked after `ms` milliseconds. */
async function startsWithin(waiting: Promise<void>, ms: number): Promise<boolean> {
  let started = false;
  void waiting.then(() => (started = true));
  await vi.advanceTimersByTimeAsync(ms);
  return started;
}

describe('waiting for a newer version before the scene starts', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('starts at once when the page did not come from the cache, and when the visitor is offline', async () => {
    const firstVisit = containerWith({ controlled: false });
    expect(await startsWithin(waitForNewerVersion(firstVisit.container, true), 0)).toBe(true);
    const offline = containerWith({});
    expect(await startsWithin(waitForNewerVersion(offline.container, false), 0)).toBe(true);
    expect(offline.registration.update).not.toHaveBeenCalled();
  });

  it('starts as soon as the server says that nothing is newer, or cannot be asked', async () => {
    expect(await startsWithin(waitForNewerVersion(containerWith({}).container, true), 0)).toBe(true);
    const unreachable = containerWith({ update: () => Promise.reject(new Error('unreachable')) });
    expect(await startsWithin(waitForNewerVersion(unreachable.container, true), 0)).toBe(true);
  });

  it('does not wait long for a server that does not answer', async () => {
    const silent = containerWith({ update: () => new Promise(() => undefined) });
    const waiting = waitForNewerVersion(silent.container, true);
    expect(await startsWithin(waiting, CHECK_LIMIT_MS - 1)).toBe(false);
    expect(await startsWithin(waiting, 1)).toBe(true);
  });

  it('waits while a newer version is downloaded, but not without end', async () => {
    const waiting = waitForNewerVersion(containerWith({ installing: new FakeWorker() }).container, true);
    expect(await startsWithin(waiting, INSTALL_LIMIT_MS - 1)).toBe(false);
    expect(await startsWithin(waiting, 1)).toBe(true);
  });

  it('starts with the version it has when the newer one cannot be installed', async () => {
    const worker = new FakeWorker();
    const waiting = waitForNewerVersion(containerWith({ installing: worker }).container, true);
    expect(await startsWithin(waiting, 1000)).toBe(false);
    worker.become('redundant');
    expect(await startsWithin(waiting, 0)).toBe(true);
  });
});
