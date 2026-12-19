/**
 * How the expected request is compared against the observed one.
 * `searchParams` and `body` match by subset of top-level keys with deep
 * equality per key — `{ body: { productName: 'Milk' } }` matches even if
 * the real request also carries `id` or `createdAt` — unless `exact: true`,
 * which requires strict equality of the whole object.
 *
 * A repeated key in the real query (`?tag=a&tag=b`) collapses to a single
 * value — the last one — before comparing, because the registry builds
 * `searchParams` with `Object.fromEntries`: if your application relies on a
 * key appearing more than once, this comparison won't detect it.
 */
export interface RequestSpecOptions {
  searchParams?: Record<string, string>
  body?: unknown
  exact?: boolean
}

/**
 * Describes the request a network matcher looks for in the observed
 * traffic. Built with `request()` or one of its shortcuts (`get`, `post`,
 * `put`, `patch`, `del`, `query`); there's no need to build it by hand.
 *
 * A relative path (`get('/api/x')`) leaves `origin` unset and matches any
 * origin — both a same-origin request to `/api/x` and one to
 * `https://other.host/api/x`. Passing an absolute `http(s)://` URL pins
 * `origin`, extracts `path` as its `pathname`, and merges any inline query
 * parameters with `options.searchParams` (`options.searchParams` wins on
 * key collision).
 */
export interface RequestSpec extends RequestSpecOptions {
  method: string
  origin?: string
  path: string
}

const ABSOLUTE_HTTP_URL = /^https?:\/\//i

function mergeSearchParams(
  parsed: URL,
  options?: RequestSpecOptions,
): Record<string, string> | undefined {
  const urlSearchParams = parsed.search
    ? Object.fromEntries(parsed.searchParams)
    : undefined
  return urlSearchParams !== undefined
    ? { ...urlSearchParams, ...options?.searchParams }
    : options?.searchParams
}

/**
 * Escape hatch for any HTTP method, including ones MSW doesn't expose as
 * its own helper (`QUERY`). The shortcuts (`get`, `post`, …) are
 * `request(fixedMethod, ...)`; for any other method, or to leave the method
 * explicit in the test itself, use this directly.
 *
 * Accepts either a pathname (`'/api/products'`, optionally with inline
 * query parameters) or an absolute `http(s)://` URL
 * (`'https://api.example.com/products'`). Absolute URLs pin `origin`, and
 * inline query parameters on either form are merged with
 * `options.searchParams` (`options.searchParams` wins on collision).
 *
 * @example
 * ```ts
 * import { request } from '@yabbadabbadev/pepito'
 *
 * await expect(request('QUERY', '/api/products')).toHaveBeenRequested()
 * ```
 */
export function request(
  method: string,
  path: string,
  options?: RequestSpecOptions,
): RequestSpec {
  const normalizedMethod = method.toUpperCase()

  if (!ABSOLUTE_HTTP_URL.test(path)) {
    if (!path.includes('?')) {
      return { method: normalizedMethod, path, ...options }
    }

    const parsed = new URL(path, 'http://pepito.local')
    const mergedSearchParams = mergeSearchParams(parsed, options)
    return {
      method: normalizedMethod,
      path: parsed.pathname,
      ...options,
      ...(mergedSearchParams !== undefined
        ? { searchParams: mergedSearchParams }
        : {}),
    }
  }

  const parsed = new URL(path)
  const mergedSearchParams = mergeSearchParams(parsed, options)

  return {
    method: normalizedMethod,
    origin: parsed.origin,
    path: parsed.pathname,
    ...options,
    ...(mergedSearchParams !== undefined
      ? { searchParams: mergedSearchParams }
      : {}),
  }
}

/**
 * Describes an expected `GET` request.
 *
 * @example
 * ```ts
 * import { get } from '@yabbadabbadev/pepito'
 *
 * await expect(get('/api/products', { searchParams: { filter: 'bread' } })).toHaveBeenRequested()
 * ```
 */
export const get: (
  path: string,
  options?: RequestSpecOptions,
) => RequestSpec = (path, options) => request('GET', path, options)

/** Describes an expected `POST` request; same shape as {@link get}. */
export const post: typeof get = (path, options) =>
  request('POST', path, options)

/** Describes an expected `PUT` request; same shape as {@link get}. */
export const put: typeof get = (path, options) => request('PUT', path, options)

/** Describes an expected `PATCH` request; same shape as {@link get}. */
export const patch: typeof get = (path, options) =>
  request('PATCH', path, options)

/**
 * Describes an expected `DELETE` request; same shape as {@link get}.
 * Named `del` because `delete` is a reserved word.
 */
export const del: typeof get = (path, options) =>
  request('DELETE', path, options)

/**
 * Describes an expected `QUERY` request — the method this package's spec
 * introduces, between `GET` and `POST`. The relevant option is usually
 * `searchParams`, not `body`: it's called `searchParams` and not `query` on
 * purpose, because `query` is already the name of this HTTP method in the
 * same API. MSW 2.15 doesn't expose `query` as a handler helper yet — it's
 * declared with `http.all` and filtered by method — but pepito's traffic
 * registry observes it just the same, because it reads `request.method` as
 * a plain string.
 */
export const query: typeof get = (path, options) =>
  request('QUERY', path, options)
