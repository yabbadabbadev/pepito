import type { ReactNode } from 'react'
import {
  render,
  type RenderOptions,
  type RenderResult,
} from 'vitest-browser-react'
import { mountCore } from './mount-core'
import type { MountOptions } from './mount-core'

/** Options for React {@link mount}, including `vitest-browser-react` render options. */
export interface ReactMountOptions extends MountOptions {
  /** Forwarded to `vitest-browser-react`'s `render(ui, renderOptions)`. */
  renderOptions?: RenderOptions
}

/**
 * Mounts a React node with `vitest-browser-react`, optionally on a real
 * document route and with test-specific MSW handlers.
 *
 * `path`, if given, must be a same-origin URI starting with `/`; it is
 * applied via `history.pushState` before render so the router reads it on
 * mount, and `setupNetwork()` restores the original URL in `afterEach`.
 *
 * `network`, if given, is registered with `worker.use()` before render.
 *
 * @example
 * ```tsx
 * import { mount } from '@yabbadabbadev/pepito/react'
 *
 * const screen = await mount(<App />, { path: '/products?filter=bread' })
 * await expect.element(screen.getByText('filter: bread')).toBeVisible()
 * ```
 */
export async function mount(
  ui: ReactNode,
  options?: ReactMountOptions,
): Promise<RenderResult> {
  return mountCore(ui, (c) => render(c, options?.renderOptions), options)
}
