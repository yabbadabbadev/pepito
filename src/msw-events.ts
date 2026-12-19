import type { SetupWorker } from 'msw/browser'
import {
  recordBypassResponse,
  recordMatch,
  recordMockedResponse,
  recordRequestStart,
  recordUnhandled,
} from './traffic-registry'

// The only file in the package that touches `worker.events` (spec risk 1:
// the life-cycle events API is mid-migration — see
// docs/knowledge/msw-browser-mode.md). If MSW changes that API, it gets
// fixed here without touching the registry or the matchers.
//
// Only five events: `request:end` and `unhandledException` add nothing to
// the registry (measured, see docs/knowledge/quiescencia-red-msw.md), so
// they aren't listened to.
async function readBody(clone: Request | Response): Promise<unknown> {
  try {
    const text = await clone.text()
    if (text.length === 0) return undefined
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  } catch {
    return undefined
  }
}

/**
 * Hooks up the traffic registry (traffic-registry.ts) to MSW's events.
 * `setupNetwork()` calls it once per worker, before `worker.start()`.
 */
export function watchNetwork(events: SetupWorker['events']): void {
  events.on('request:start', ({ request, requestId }) => {
    const url = new URL(request.url)
    // Clone synchronously before yielding control: once a handler reads the
    // body stream, request.clone() throws.
    const clone = request.clone()
    recordRequestStart(requestId, {
      method: request.method,
      origin: url.origin,
      path: url.pathname,
      searchParams: Object.fromEntries(url.searchParams),
      body: readBody(clone),
    })
  })

  events.on('request:match', ({ requestId }) => {
    recordMatch(requestId)
  })

  events.on('request:unhandled', ({ requestId }) => {
    recordUnhandled(requestId)
  })

  events.on('response:mocked', ({ response, requestId }) => {
    recordMockedResponse(requestId, response.status, readBody(response.clone()))
  })

  events.on('response:bypass', ({ response, requestId }) => {
    recordBypassResponse(requestId, response.status)
  })
}
