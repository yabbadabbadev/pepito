import type {
  UnhandledIgnoreRule,
  UnhandledRequestSummary,
} from './matcher-types'
import type { ResolvedRequest } from './traffic-registry'

const VITE_INTERNAL_PREFIXES = [
  '/@vite/',
  '/@fs/',
  '/@id/',
  '/__vitest_test__/',
  '/node_modules/',
] as const

const ABSOLUTE_HTTP_URL = /^https?:\/\//i

function isViteInternal(entry: ResolvedRequest): boolean {
  if (typeof location === 'undefined' || entry.origin !== location.origin) {
    return false
  }
  return VITE_INTERNAL_PREFIXES.some((prefix) => entry.path.startsWith(prefix))
}

function toSummary(entry: ResolvedRequest): UnhandledRequestSummary {
  const query = new URLSearchParams(entry.searchParams).toString()
  const url = `${entry.origin}${entry.path}${query ? `?${query}` : ''}`
  return {
    method: entry.method,
    origin: entry.origin,
    path: entry.path,
    url,
  }
}

function matchesIgnoreRule(
  entry: ResolvedRequest,
  rule: UnhandledIgnoreRule,
): boolean {
  if (typeof rule === 'string') {
    const target = ABSOLUTE_HTTP_URL.test(rule)
      ? `${entry.origin}${entry.path}`
      : entry.path
    return target.startsWith(rule)
  }

  if (rule instanceof RegExp) {
    return rule.test(entry.path) || rule.test(`${entry.origin}${entry.path}`)
  }

  return rule(toSummary(entry))
}

/**
 * Decides whether an unhandled request should be excluded from
 * `toHaveNoUnhandledRequests()`: same-origin Vite/Vitest dev-server
 * internals are excluded by default, plus any entry matching a caller's
 * `ignore` rule.
 */
export function isIgnoredUnhandled(
  entry: ResolvedRequest,
  ignore?: readonly UnhandledIgnoreRule[],
): boolean {
  if (isViteInternal(entry)) return true
  if (!ignore || ignore.length === 0) return false
  return ignore.some((rule) => matchesIgnoreRule(entry, rule))
}
