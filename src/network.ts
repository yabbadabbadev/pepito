import { formatTraffic } from './failure-messages'
import { snapshotAfterIdle } from './traffic-registry'

/**
 * Opaque marker that `expect.network()` hangs off. It doesn't identify a
 * request but the overall traffic observed by the registry: a symbol keeps
 * any real value from the application (a string, a spec object) from
 * accidentally slipping in where only this marker makes sense —
 * `toHaveNoUnhandledRequests` requires it with `===` before looking at the
 * traffic.
 */
export const NETWORK_TARGET: unique symbol = Symbol('pepito:network-target')

/**
 * Diagnostic utilities over the observed traffic, for inspecting it outside
 * an assertion (for example, while debugging a failing test).
 */
export const network = {
  /**
   * Waits for the network to settle and dumps the observed traffic via
   * `console.log`, in the same format that appears in the network matchers'
   * failure messages.
   *
   * @example
   * ```ts
   * await fetch('/api/products')
   * await network.log()
   * ```
   */
  async log(): Promise<void> {
    const traffic = await snapshotAfterIdle()
    console.log(formatTraffic(traffic))
  },

  /**
   * Waits for the network to settle using the same two-observation stability
   * check as the negated matchers, without asserting anything.
   *
   * Useful before visual regression screenshots (`toMatchScreenshot`) so the
   * capture does not stabilize on a loading state while requests are still in
   * flight.
   *
   * @example
   * ```tsx
   * const screen = await mount(<App />)
   * await network.idle()
   * await expect.element(screen.getByRole('main')).toMatchScreenshot('catalog')
   * ```
   *
   * @throws If in-flight requests do not settle within `QUIESCENCE_TIMEOUT_MS`,
   * listing the pending requests.
   */
  async idle(): Promise<void> {
    await snapshotAfterIdle()
  },
}
