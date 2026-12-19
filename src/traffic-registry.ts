/**
 * Traffic entry as it lives in the registry while the test runs: `body` and
 * `responseBody` are promises because they can only be read once (measured
 * — see `.agents/docs/references/measured-foundations.md`) and are stored
 * without awaiting, so as not to block the `request:start` listener that
 * opens them.
 */
export interface ObservedRequest {
  requestId: string
  method: string
  origin: string
  path: string
  searchParams: Record<string, string>
  body: Promise<unknown>
  matched: boolean
  mocked: boolean
  bypassed: boolean
  unhandled: boolean
  status: number | null
  responseBody: Promise<unknown>
}

/** Same shape as {@link ObservedRequest} with `body` and `responseBody` already resolved: what the matchers and failure messages see. */
export interface ResolvedRequest extends Omit<
  ObservedRequest,
  'body' | 'responseBody'
> {
  body: unknown
  responseBody: unknown
}

const traffic = new Map<string, ObservedRequest>()

// A Set of in-flight requestId, not an integer: a close event with no prior
// request:start (traffic from before a resetTraffic) is simply ignored,
// instead of leaving a counter stuck negative without anyone noticing.
// Measured in docs/knowledge/quiescencia-red-msw.md.
const pending = new Set<string>()

/**
 * Opens a traffic entry with what can only be read at `request:start`
 * (measured — see `.agents/docs/references/measured-foundations.md`) and
 * marks it in flight.
 * `watchNetwork` (msw-events.ts) is the only caller.
 */
export function recordRequestStart(
  requestId: string,
  startFields: Pick<
    ObservedRequest,
    'method' | 'origin' | 'path' | 'searchParams' | 'body'
  >,
): void {
  traffic.set(requestId, {
    requestId,
    ...startFields,
    matched: false,
    mocked: false,
    bypassed: false,
    unhandled: false,
    status: null,
    responseBody: Promise.resolve(undefined),
  })
  pending.add(requestId)
}

/**
 * Marks that a handler matched the route. By itself it doesn't imply it
 * responded — a `passthrough()` also emits this event — which is why
 * `toHaveBeenIntercepted` (matchers.ts) additionally requires
 * {@link recordMockedResponse}.
 */
export function recordMatch(requestId: string): void {
  const entry = traffic.get(requestId)
  if (entry) entry.matched = true
}

/** Records the response a handler produced and closes the request (removes it from `pending`). */
export function recordMockedResponse(
  requestId: string,
  status: number,
  responseBody: Promise<unknown>,
): void {
  const entry = traffic.get(requestId)
  if (entry) {
    entry.mocked = true
    entry.status = status
    entry.responseBody = responseBody
  }
  pending.delete(requestId)
}

/** Records that the request went out to the real network (passthrough or no handler) and closes the request. */
export function recordBypassResponse(requestId: string, status: number): void {
  const entry = traffic.get(requestId)
  if (entry) {
    entry.bypassed = true
    entry.status = status
  }
  pending.delete(requestId)
}

/** Marks a request as unhandled; this is what the `toHaveNoUnhandledRequests` guardrail reads. */
export function recordUnhandled(requestId: string): void {
  const entry = traffic.get(requestId)
  if (entry) entry.unhandled = true
}

/**
 * Resolves the pending `body`/`responseBody` promises and returns a
 * snapshot of the traffic accumulated so far. Doesn't empty the registry:
 * several calls within the same test see the same history plus whatever is
 * new.
 */
export async function snapshotTraffic(): Promise<ResolvedRequest[]> {
  return Promise.all(
    [...traffic.values()].map(async (entry) => ({
      ...entry,
      body: await entry.body,
      responseBody: await entry.responseBody,
    })),
  )
}

/** Empties the registry and the in-flight counter; called by `setupNetwork()` in its `afterEach`. */
export function resetTraffic(): void {
  traffic.clear()
  pending.clear()
}

/** Number of requests with no close event yet. See {@link waitForNetworkIdle}. */
export function inFlightCount(): number {
  return pending.size
}

/** Poll interval for `waitForNetworkIdle`; also used by the retrying matchers. */
export const RETRY_INTERVAL_MS = 25

/** Default budget for {@link waitForNetworkIdle} before it throws with a dump of what's pending. */
export const QUIESCENCE_TIMEOUT_MS = 4000

// Capture real timers at module load time so `vi.useFakeTimers()` in user
// tests cannot freeze network polling or quiescence waits.
const nativeSetTimeout = globalThis.setTimeout
const nativeDateNow = Date.now.bind(Date)

/** Monotonic-safe wall-clock timestamp unaffected by `vi.useFakeTimers()`. */
export function realNow(): number {
  return nativeDateNow()
}

/** Sleeps on the real browser timer, unaffected by `vi.useFakeTimers()`. */
export function sleepReal(ms: number): Promise<void> {
  return new Promise((resolve) => {
    nativeSetTimeout(resolve, ms)
  })
}

/**
 * Waits for the in-flight request counter to reach zero.
 *
 * Polls instead of reacting to an event because the close of the last
 * request can arrive before any waiting listener gets installed. If the
 * timeout runs out, it throws with a dump of what's pending instead of
 * returning a boolean.
 *
 * Callers asserting absence or exact counts should use
 * {@link snapshotAfterIdle}, which applies a two-observation stability check
 * to narrow the service-worker postMessage blind window.
 *
 * @param timeoutMs - The real budget for this call: what governs when it throws.
 * @param reportedTimeoutMs - The total budget shown in the timeout error message.
 */
export async function waitForNetworkIdle(
  timeoutMs: number = QUIESCENCE_TIMEOUT_MS,
  reportedTimeoutMs: number = timeoutMs,
): Promise<void> {
  const deadline = realNow() + timeoutMs
  while (pending.size > 0) {
    if (realNow() >= deadline) {
      const dump = [...pending]
        .map((requestId) => {
          const entry = traffic.get(requestId)
          return entry ? `${entry.method} ${entry.path}` : requestId
        })
        .join('\n  ')
      throw new Error(
        `the network did not settle within ${reportedTimeoutMs}ms; in flight:\n  ${dump}`,
      )
    }
    await sleepReal(RETRY_INTERVAL_MS)
  }
}

/**
 * Waits for the network to settle (two consecutive calm observations
 * separated by a poll interval) under a single shared timeout budget and
 * returns a snapshot of the accumulated traffic.
 */
export async function snapshotAfterIdle(): Promise<ResolvedRequest[]> {
  const deadline = realNow() + QUIESCENCE_TIMEOUT_MS

  await sleepReal(RETRY_INTERVAL_MS)
  for (;;) {
    await waitForNetworkIdle(
      Math.max(1, deadline - realNow()),
      QUIESCENCE_TIMEOUT_MS,
    )
    await sleepReal(RETRY_INTERVAL_MS)
    if (inFlightCount() === 0) return snapshotTraffic()
  }
}
