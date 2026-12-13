import type { ResolvedRequest } from '../src/traffic-registry'
import { isIgnoredUnhandled } from '../src/unhandled-filter'

const unhandledEntry = (
  partial: Partial<ResolvedRequest> = {},
): ResolvedRequest => ({
  requestId: 'r1',
  method: 'GET',
  origin: location.origin,
  path: '/api/forgotten',
  searchParams: {},
  body: undefined,
  matched: false,
  mocked: false,
  bypassed: true,
  unhandled: true,
  status: 404,
  responseBody: undefined,
  ...partial,
})

test('ignores same-origin Vite and Vitest internal paths by default', () => {
  const internalPaths = [
    '/@vite/client',
    '/@fs/Users/dev/app/src/main.ts',
    '/@id/__x00__virtual:module',
    '/__vitest_test__/runner.js',
    '/node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs',
  ]

  for (const path of internalPaths) {
    expect(isIgnoredUnhandled(unhandledEntry({ path }))).toBe(true)
  }
})

test('does not ignore cross-origin requests even when their path matches a Vite prefix', () => {
  expect(
    isIgnoredUnhandled(
      unhandledEntry({
        origin: 'https://cdn.example.invalid',
        path: '/node_modules/pkg/index.js',
      }),
    ),
  ).toBe(false)
})

test('does not ignore normal application paths by default', () => {
  expect(isIgnoredUnhandled(unhandledEntry({ path: '/api/forgotten' }))).toBe(
    false,
  )
  expect(
    isIgnoredUnhandled(unhandledEntry({ path: '/images/thumb.jpeg' })),
  ).toBe(false)
})

test('string rules match by pathname prefix or origin+path prefix for http(s) strings', () => {
  const localImage = unhandledEntry({ path: '/images/thumbnails/a.jpeg' })
  const favicon = unhandledEntry({ path: '/favicon.ico' })
  const externalFont = unhandledEntry({
    origin: 'https://fonts.googleapis.com',
    path: '/css2',
  })

  expect(isIgnoredUnhandled(localImage, ['/images/'])).toBe(true)
  expect(isIgnoredUnhandled(favicon, ['/favicon.ico'])).toBe(true)
  expect(isIgnoredUnhandled(localImage, ['/assets/'])).toBe(false)

  expect(
    isIgnoredUnhandled(externalFont, ['https://fonts.googleapis.com/']),
  ).toBe(true)
  expect(
    isIgnoredUnhandled(externalFont, ['https://other.example.invalid/']),
  ).toBe(false)
})

test('RegExp rules match against either path or origin+path', () => {
  const localImage = unhandledEntry({ path: '/images/thumbnails/a.jpeg' })
  const externalFont = unhandledEntry({
    origin: 'https://fonts.googleapis.com',
    path: '/css2',
  })

  expect(isIgnoredUnhandled(localImage, [/^\/images\//])).toBe(true)
  expect(
    isIgnoredUnhandled(externalFont, [/^https:\/\/fonts\.googleapis\.com\//]),
  ).toBe(true)
  expect(isIgnoredUnhandled(localImage, [/^\/fonts\//])).toBe(false)
})

test('predicate rules receive a clean summary with method, origin, path, and url', () => {
  const seen: unknown[] = []
  const entry = unhandledEntry({
    method: 'POST',
    origin: 'https://analytics.example.invalid',
    path: '/collect',
    searchParams: { v: '2' },
    body: { secret: true },
  })

  const ignored = isIgnoredUnhandled(entry, [
    (summary) => {
      seen.push(summary)
      return summary.method === 'POST' && summary.path === '/collect'
    },
  ])

  expect(ignored).toBe(true)
  expect(seen).toEqual([
    {
      method: 'POST',
      origin: 'https://analytics.example.invalid',
      path: '/collect',
      url: 'https://analytics.example.invalid/collect?v=2',
    },
  ])
})
