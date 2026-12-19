import {
  render,
  type Component,
  type ComponentImport,
  type ComponentOptions,
  type RenderResult,
  type SetupOptions,
} from 'vitest-browser-svelte'
import { mountCore } from './mount-core'
import type { MountOptions } from './mount-core'

/** Options for Svelte {@link mount}, including `vitest-browser-svelte` render and setup options. */
export interface SvelteMountOptions<
  C extends Component,
  W extends Component = never,
> extends MountOptions {
  /** Component props and context forwarded to `vitest-browser-svelte`'s `render`. */
  renderOptions?: ComponentOptions<C>
  /** Target and wrapper options forwarded to `vitest-browser-svelte`'s `render`. */
  setupOptions?: SetupOptions<W>
}

/**
 * Mounts a Svelte component with `vitest-browser-svelte`, optionally on a
 * real document route and with test-specific MSW handlers.
 *
 * `path`, if given, must be a same-origin URI starting with `/`; it is
 * applied via `history.pushState` before render so the router reads it on
 * mount, and `setupNetwork()` restores the original URL in `afterEach`.
 *
 * `network`, if given, is registered with `worker.use()` before render.
 *
 * @example
 * ```ts
 * import { mount } from '@yabbadabbadev/pepito/svelte'
 * import App from './App.svelte'
 *
 * const screen = await mount(App, { path: '/products' })
 * await expect.element(screen.getByText('Products')).toBeVisible()
 * ```
 */
export async function mount<C extends Component, W extends Component = never>(
  component: ComponentImport<C>,
  options?: SvelteMountOptions<C, W>,
): Promise<RenderResult<C, W>> {
  return mountCore(
    component,
    (c) => render(c, options?.renderOptions, options?.setupOptions),
    options,
  )
}
