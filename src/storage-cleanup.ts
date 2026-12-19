/**
 * Clears origin-scoped browser storage (`localStorage`, `sessionStorage`, and
 * readable cookies) that Vitest browser mode shares across tests running on
 * the same worker.
 *
 * Each cookie is expired both with `path=/` and without an explicit `path`.
 * Known limit: cookies set with an explicit non-root `path` or `domain`
 * cannot be enumerated from `document.cookie` and remain untouched.
 *
 * @example
 * ```ts
 * afterEach(() => {
 *   clearOriginStorage()
 * })
 * ```
 */
export function clearOriginStorage(): void {
  localStorage.clear()
  sessionStorage.clear()

  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]?.trim()
    if (!name) continue
    document.cookie = `${name}=;expires=${new Date(0).toUTCString()};path=/`
    document.cookie = `${name}=;expires=${new Date(0).toUTCString()}`
  }
}
