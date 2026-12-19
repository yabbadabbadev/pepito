import { expect } from 'vitest'
import {
  noUnhandledRequestsFailureMessage,
  requestCountFailureMessage,
  requestFailureMessage,
  respondedWithFailureMessage,
} from './failure-messages'
import type {
  ExpectedResponse,
  NoUnhandledRequestsOptions,
} from './matcher-types'
import { NETWORK_TARGET } from './network'
import type { RequestSpec } from './request-descriptors'
import { matchesBody, matchesSpec } from './spec-matching'
import {
  realNow,
  RETRY_INTERVAL_MS,
  sleepReal,
  snapshotAfterIdle,
  snapshotTraffic,
} from './traffic-registry'
import type { ResolvedRequest } from './traffic-registry'
import { isIgnoredUnhandled } from './unhandled-filter'

// 1s of margin on top of polling every RETRY_INTERVAL_MS: enough for a
// request fired right after the assert to have time to complete its real
// trip through the service worker (browser mode, not a same-thread mock).
const RETRY_TIMEOUT_MS = 1000

// The shorthand `toHaveRespondedWith(500)` and the long form
// `toHaveRespondedWith({ status: 500 })` coexist in the public signature so
// the common case doesn't force wrapping an object; normalizing here, once,
// avoids spreading the `typeof` check across the rest of the matcher.
function normalizeExpectedResponse(
  expected: number | ExpectedResponse,
): ExpectedResponse {
  return typeof expected === 'number' ? { status: expected } : expected
}

/**
 * Polls `snapshotTraffic()` until an entry matches `spec` and satisfies
 * `isSatisfyingEntry`, or until `RETRY_TIMEOUT_MS` runs out. Returns the
 * last traffic seen even if there was never a positive verdict: the
 * matchers need it to compose the failure message.
 */
async function pollTraffic(
  spec: RequestSpec,
  isSatisfyingEntry: (entry: ResolvedRequest) => boolean,
): Promise<{ traffic: ResolvedRequest[]; pass: boolean }> {
  const deadline = realNow() + RETRY_TIMEOUT_MS

  for (;;) {
    const traffic = await snapshotTraffic()
    const pass = traffic.some(
      (entry) => matchesSpec(entry, spec) && isSatisfyingEntry(entry),
    )
    if (pass || realNow() >= deadline) return { traffic, pass }
    await sleepReal(RETRY_INTERVAL_MS)
  }
}

/**
 * Single decision point between retrying and waiting for calm. `.not`
 * needs quiescence: retrying until something shows up, applied to an
 * absence, would give a false positive with any request still in flight
 * (the DETERMINISM test in matchers-quiescence.test.ts catches exactly
 * that). The positive case keeps the retrying poll because there it's the
 * request arriving that matters, not the whole network going quiet.
 */
async function resolveTraffic(
  spec: RequestSpec,
  isSatisfyingEntry: (entry: ResolvedRequest) => boolean,
  isNot: boolean,
): Promise<{ traffic: ResolvedRequest[]; pass: boolean }> {
  if (!isNot) return pollTraffic(spec, isSatisfyingEntry)

  const traffic = await snapshotAfterIdle()
  return {
    traffic,
    pass: traffic.some(
      (entry) => matchesSpec(entry, spec) && isSatisfyingEntry(entry),
    ),
  }
}

expect.extend({
  async toHaveBeenRequested(spec: RequestSpec) {
    const { traffic, pass } = await resolveTraffic(spec, () => true, this.isNot)

    return {
      pass,
      message: () =>
        requestFailureMessage({
          utils: this.utils,
          matcherName: 'toHaveBeenRequested',
          spec,
          traffic,
          isNot: this.isNot,
        }),
    }
  },

  async toHaveBeenIntercepted(spec: RequestSpec) {
    // Neither passthrough (matched without mocked) nor the 500 MSW
    // fabricates in error mode (mocked without matched) count as
    // intercepted: the handler itself has to have responded. See
    // docs/knowledge/msw-browser-mode.md.
    const { traffic, pass } = await resolveTraffic(
      spec,
      (entry) => entry.matched && entry.mocked,
      this.isNot,
    )

    return {
      pass,
      message: () =>
        requestFailureMessage({
          utils: this.utils,
          matcherName: 'toHaveBeenIntercepted',
          spec,
          traffic,
          isNot: this.isNot,
        }),
    }
  },

  async toHaveRespondedWith(
    spec: RequestSpec,
    expected: number | ExpectedResponse,
  ) {
    const expectedResponse = normalizeExpectedResponse(expected)

    // The above (intercepted: neither passthrough nor an MSW-fabricated
    // error, see toHaveBeenIntercepted above), plus this response: exact
    // status plus, if given, a subset of the response body using the same
    // rules matchesSpec applies to the request.
    const isSatisfyingEntry = (entry: ResolvedRequest): boolean =>
      entry.matched &&
      entry.mocked &&
      entry.status === expectedResponse.status &&
      (expectedResponse.body === undefined ||
        matchesBody(
          entry.responseBody,
          expectedResponse.body,
          expectedResponse.exact,
        ))

    const { traffic, pass } = await resolveTraffic(
      spec,
      isSatisfyingEntry,
      this.isNot,
    )

    return {
      pass,
      message: () =>
        respondedWithFailureMessage({
          utils: this.utils,
          spec,
          expected: expectedResponse,
          traffic,
          isNot: this.isNot,
        }),
    }
  },

  async toHaveBeenRequestedTimes(spec: RequestSpec, count: number) {
    // Always waits for calm, negated with `.not` or not: an exact count
    // taken mid-traffic is as false as an absence taken mid-traffic (the
    // other DETERMINISM test in the same test file).
    const traffic = await snapshotAfterIdle()
    const matchingEntries = traffic.filter((entry) => matchesSpec(entry, spec))
    const foundCount = matchingEntries.length

    return {
      pass: foundCount === count,
      message: () =>
        requestCountFailureMessage({
          utils: this.utils,
          spec,
          expectedCount: count,
          foundCount,
          traffic,
          isNot: this.isNot,
        }),
    }
  },

  async toHaveNoUnhandledRequests(
    received: unknown,
    options?: NoUnhandledRequestsOptions,
  ) {
    // This matcher doesn't describe a request: it hangs off
    // `expect.network()`, the only place that produces the
    // `NETWORK_TARGET` marker. Used on anything else (a `get(...)`
    // descriptor, a string) is a usage error, not an assertion failing on
    // data.
    if (received !== NETWORK_TARGET) {
      throw new Error(
        'toHaveNoUnhandledRequests is used through expect.network(), not on a request descriptor: expect.network().toHaveNoUnhandledRequests()',
      )
    }

    const traffic = await snapshotAfterIdle()
    const unhandledEntries = traffic.filter(
      (entry) => entry.unhandled && !isIgnoredUnhandled(entry, options?.ignore),
    )

    return {
      pass: unhandledEntries.length === 0,
      message: () =>
        noUnhandledRequestsFailureMessage({
          utils: this.utils,
          unhandledEntries,
          traffic,
          isNot: this.isNot,
        }),
    }
  },
})

// Vitest doesn't allow declaring new properties on `ExpectStatic` via
// `expect.extend`: `expect.extend` only installs matchers inside an
// `Assertion`. `expect.network()` needs to be a top-level function on
// `expect` itself, so it's assigned directly; the type shape comes from the
// `ExpectStatic` augmentation in matcher-types.ts.
expect.network = () => expect(NETWORK_TARGET)
