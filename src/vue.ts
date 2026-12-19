import { render, type RenderResult } from 'vitest-browser-vue'
import { mountCore } from './mount-core'
import type { MountOptions } from './mount-core'

type VueRenderParameters = Parameters<typeof render>

/** Options for Vue {@link mount}, including `vitest-browser-vue` render options. */
export interface VueMountOptions extends MountOptions {
  /** Forwarded to `vitest-browser-vue`'s `render(component, renderOptions)`. */
  renderOptions?: VueRenderParameters[1]
}

/**
 * Mounts a Vue component with `vitest-browser-vue`, optionally on a real
 * document route and with test-specific MSW handlers.
 *
 * `path`, if given, must be a same-origin URI starting with `/`; it is
 * applied via `history.pushState` before render so the router reads it on
 * mount, and `setupNetwork()` restores the original URL in `afterEach`.
 *
 * `network`, if given, is registered with `worker.use()` before render.
 *
 * @example
 * ```ts
 * import { mount } from '@yabbadabbadev/pepito/vue'
 * import App from './App.vue'
 *
 * const screen = await mount(App, { path: '/products' })
 * await expect.element(screen.getByText('Products')).toBeVisible()
 * ```
 */
export async function mount(
  component: VueRenderParameters[0],
  options?: VueMountOptions,
): Promise<RenderResult<Record<string, unknown>>> {
  return mountCore(component, (c) => render(c, options?.renderOptions), options)
}
