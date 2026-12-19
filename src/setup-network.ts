import type { RequestHandler } from 'msw'
import { setupWorker } from 'msw/browser'
import type { SetupWorker, StartOptions } from 'msw/browser'
import { afterEach, beforeAll } from 'vitest'
import { watchNetwork } from './msw-events'
import {
  registerNetworkContext,
  requireNetworkContext,
} from './network-singleton'
import { clearOriginStorage } from './storage-cleanup'
import { resetTraffic } from './traffic-registry'

/**
 * Starts the MSW worker, hooks up the traffic registry, and registers
 * between-test cleanup in `afterEach`: traffic registry, test-specific
 * handlers, document URL, and origin storage (`localStorage`,
 * `sessionStorage`, and root cookies) are reset after every test.
 *
 * Call once per test file (typically from a `setupFiles` entry in
 * `vitest.config`), never inside an individual test.
 *
 * Known limit: cookies set with an explicit non-root `path` or `domain`
 * cannot be enumerated via `document.cookie` and survive between tests.
 *
 * @param handlers - Initial MSW handlers, same as `setupWorker`.
 * @param startOptions - Passed straight through to `worker.start()`.
 * @returns The MSW `SetupWorker`, so individual tests can call `worker.use()`.
 *
 * @example
 * ```ts
 * import { http, HttpResponse } from 'msw'
 * import { setupNetwork } from '@yabbadabbadev/pepito'
 *
 * setupNetwork([
 *   http.get('/api/products', () => HttpResponse.json([])),
 * ])
 * ```
 */
export function setupNetwork(
  handlers: RequestHandler[],
  startOptions?: StartOptions,
): SetupWorker {
  const worker = setupWorker(...handlers)

  // Hook up listeners before start(), the earliest point that can emit traffic.
  watchNetwork(worker.events)
  registerNetworkContext({ worker, initialHref: location.href })

  beforeAll(async () => {
    await worker.start({ quiet: true, ...startOptions })
  })

  afterEach(() => {
    resetTraffic()
    worker.resetHandlers()
    // Defensive RFC 6265 ordering: clear cookies before restoring the URL.
    clearOriginStorage()
    history.replaceState(
      {},
      '',
      requireNetworkContext('setupNetwork').initialHref,
    )
  })

  return worker
}
