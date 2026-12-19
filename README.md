# pepito

[![npm version](https://img.shields.io/npm/v/%40yabbadabbadev%2Fpepito?logo=npm&logoColor=white)](https://www.npmjs.com/package/@yabbadabbadev/pepito)

Network test utilities for Vitest browser mode: mount the application with
`mount` and assert on the traffic observed by MSW with `expect` matchers. It
doesn't abstract MSW — handlers are still declared with the usual
`http.get(...)` — it only provides the startup, the traffic registry and the
matchers to query it.

## 1. Install and start

`vitest` and `msw` are **peerDependencies**: install them if your project
doesn't already have them.

> **TypeScript compatibility with `msw@^3`:** `msw@^3` declares
> `typescript >= 5.9.x` as an optional peer dependency, which npm still
> enforces when TypeScript is already present in your project (producing
> `npm ERESOLVE` on TypeScript 5.8). If your project is pinned to
> TypeScript 5.8, either upgrade TypeScript to `>= 5.9` or install
> `msw@^2.15.0`, which `@yabbadabbadev/pepito` also supports.

### Core (any framework)

The core — `setupNetwork`, matchers, request descriptors, `network.log()` —
works without any framework adapter.

```bash
npm i -D @yabbadabbadev/pepito msw
npx msw init public --save
```

Call `setupNetwork` once, in a `setupFiles` file of `vitest.config`:

```ts
// vitest.setup.ts
import { setupNetwork } from '@yabbadabbadev/pepito'
import { handlers } from './handlers'

setupNetwork(handlers)
```

```ts
// vitest.config.ts
export default defineConfig({
  test: {
    setupFiles: ['./vitest.setup.ts'],
    browser: {/* … */},
  },
})
```

### React

```bash
npm i -D @yabbadabbadev/pepito msw vitest-browser-react
npx msw init public --save
```

```tsx
import { mount } from '@yabbadabbadev/pepito/react'
import { App } from '../src/App'

const screen = await mount(<App />, { path: '/products' })
```

### Vue

```bash
npm i -D @yabbadabbadev/pepito msw vitest-browser-vue
npx msw init public --save
```

```ts
import { mount } from '@yabbadabbadev/pepito/vue'
import App from '../src/App.vue'

const screen = await mount(App, { path: '/products' })
```

### Svelte

```bash
npm i -D @yabbadabbadev/pepito msw vitest-browser-svelte
npx msw init public --save
```

```ts
import { mount } from '@yabbadabbadev/pepito/svelte'
import App from '../src/App.svelte'

const screen = await mount(App, { path: '/products' })
```

### Custom framework adapter

If you use a framework without an official subpath (Lit, Preact, Angular,
Solid, …), build your own adapter with `mountCore`:

```ts
import { render } from 'vitest-browser-lit'
import { mountCore, type MountOptions } from '@yabbadabbadev/pepito'

export function mount<TComponent>(
  component: TComponent,
  options?: MountOptions,
) {
  return mountCore(component, (c) => render(c), options)
}
```

`mountCore` applies `pushState` for routing and registers test-specific
MSW handlers before calling your `render` function. Its return type is
generic and infers the full result type from your `render`.

### Configuring `setupNetwork`

`setupNetwork`'s second argument passes straight through to
`worker.start()`, with no wrapper of its own. For example, to fail tests on
unhandled requests instead of logging a console warning:

```ts
// vitest.setup.ts
import { setupNetwork } from '@yabbadabbadev/pepito'
import { handlers } from './handlers'

setupNetwork(handlers, { onUnhandledFrame: 'error' })
```

`onUnhandledFrame` is the MSW 3 option name; on MSW 2, use
`onUnhandledRequest`.

Importing anything from `@yabbadabbadev/pepito` — even just `setupNetwork` —
registers the matcher types on `expect` automatically. Make sure your test
`tsconfig` includes the setup file; otherwise `tsc` will report `TS2339` on
`expect(...).toHaveBeenRequested()` even when tests pass at runtime.

## 2. Mount the application

`mount` (exported from `@yabbadabbadev/pepito/react`, `/vue`, and `/svelte`)
wraps the corresponding `vitest-browser-*` `render` and returns its result
unwrapped.

`setupNetwork` must run before `mount`, **even in tests with no network
calls**. That coupling is deliberate: `setupNetwork` also installs URL and
storage cleanup between tests. If it is missing, `mount` fails immediately
with a setup error.

```tsx
import { http, HttpResponse } from 'msw'
import { get } from '@yabbadabbadev/pepito'
import { mount } from '@yabbadabbadev/pepito/react'
import { App } from '../src/App'
import { ProductListMother } from '../test/mothers/product-list-mother'

test('the catalog page renders the URL filter', async () => {
  const screen = await mount(<App />, {
    path: '/products?filter=bread',
    network: [
      http.get('/api/products', () =>
        HttpResponse.json(ProductListMother.catalog()),
      ),
    ],
  })

  await expect.element(screen.getByText('filter: bread')).toBeVisible()
  await expect(get('/api/products')).toHaveBeenRequested()
})
```

- `path` must be a same-origin URI starting with `/` (query and hash
  included). Your router reads it from the document's real URL instead of a
  `MemoryRouter`. Cross-origin requests belong in MSW handlers, not in
  `path` — see section 7.
- `network` registers test-specific MSW handlers via `worker.use()` before
  rendering, overriding suite handlers for matching routes. `setupNetwork()`
  resets them in `afterEach`.
- `renderOptions` forwards framework-specific options (such as `wrapper` in
  React or `props` in Vue and Svelte) to the underlying `vitest-browser-*`
  `render` call. Svelte also accepts `setupOptions`.

All options are optional — `mount(<App />)` works on its own:

```tsx
import { mount } from '@yabbadabbadev/pepito/react'
import { App } from '../src/App'

test('mounts with no path or network of its own', async () => {
  const screen = await mount(<App />)

  await expect.element(screen.getByText('Product catalog')).toBeVisible()
})
```

`path` can carry query and hash together, because both flow through the
router the same as the rest of the URI:

```tsx
const screen = await mount(<App />, { path: '/products?filter=bread#detail' })

await expect.element(screen.getByText('filter: bread')).toBeVisible()
await expect.element(screen.getByText('hash: #detail')).toBeVisible()
```

## 3. Assert a request

The five matchers, at a glance:

| Matcher                     | What it asserts                                                         |
| --------------------------- | ----------------------------------------------------------------------- |
| `toHaveBeenRequested`       | The application made the request                                        |
| `toHaveBeenRequestedTimes`  | Exactly `count` matching requests were made                             |
| `toHaveBeenIntercepted`     | One of your handlers produced the response                              |
| `toHaveRespondedWith`       | The intercepted response has the expected status/body                   |
| `toHaveNoUnhandledRequests` | No observed request was left without a handler (via `expect.network()`) |

```ts
import { get, post } from '@yabbadabbadev/pepito'

await expect(get('/api/products')).toHaveBeenRequested()
await expect(get('/api/products')).toHaveBeenRequestedTimes(2)
await expect(post('/api/products')).not.toHaveBeenRequested()
```

`get`, `post`, `put`, `patch`, `del` and `query` describe the expected
request — all six are shortcuts for `request(method, path)` with the method
already fixed (and `request()` normalizes methods to uppercase). A relative
path (`'/api/products'`) matches by pathname regardless of origin; an
absolute `http(s)://` URL (`'https://api.example.com/products'`) matches by
both `origin` and `pathname`. Inline query parameters on either form are
parsed and merged with `options.searchParams` (`options.searchParams` wins
on collision). For any other method use `request(method, path)` directly:

```ts
import { del, patch, put, query, request } from '@yabbadabbadev/pepito'

await expect(
  put('/api/products/1', { body: { product_name: 'Whole milk' } }),
).toHaveBeenRequested()
await expect(
  patch('/api/products/1', { body: { stock: 3 } }),
).toHaveBeenRequested()
await expect(del('/api/products/1')).toHaveBeenRequested()
await expect(
  query('/api/products', { searchParams: { filter: 'bread' } }),
).toHaveBeenRequested()
await expect(request('OPTIONS', '/api/products')).toHaveBeenRequested()
```

Body and `searchParams` match by **subset**:

```ts
import { get, post } from '@yabbadabbadev/pepito'

await expect(
  get('/api/products', { searchParams: { filter: 'bread' } }),
).toHaveBeenRequested()
await expect(
  post('/api/products', { body: { product_name: 'Whole milk' } }),
).toHaveBeenRequested()
```

`post('/api/products', { body: { product_name: 'Whole milk' } })` matches
even if the real request also carries `id`. Pass `{ exact: true }` when you
need strict equality of the whole object, not just the keys you list in
`body`:

```ts
await expect(
  post('/api/products', {
    body: { product_name: 'Whole milk' },
    exact: true,
  }),
).toHaveBeenRequested()
```

A `searchParams` key repeated in the real URL (`?tag=a&tag=b`) collapses to
its last value before comparing — the matcher can't tell that request apart
from one where the key appears only once.

The matchers retry because a request is an effect that follows the
interaction, just like `expect.element` — there's no need to wrap them in a
`waitFor`. `.not.toHaveBeenRequested()` and `toHaveBeenRequestedTimes` are
the exception: before deciding, they wait for the network to settle, so as
not to confuse a request that hasn't arrived yet with one that never
happened.

## 4. Intercepted or escaped

`toHaveBeenRequested` and `toHaveBeenIntercepted` assert different things
(see the table in section 3). A handler with `passthrough()` satisfies the first and not the second: the
response came from the real network, not from your mock.

```ts
import { http, passthrough } from 'msw'
import { get } from '@yabbadabbadev/pepito'

// handler: http.get('/api/legacy', () => passthrough())

await fetch('/api/legacy')

await expect(get('/api/legacy')).toHaveBeenRequested() // passes
await expect(get('/api/legacy')).toHaveBeenIntercepted() // fails
```

To catch what doesn't even have a handler, the suite-wide guardrail:

```ts
await expect.network().toHaveNoUnhandledRequests()
```

`toHaveNoUnhandledRequests` hangs off `expect.network()`, not off a request
descriptor, because it doesn't describe one specific request but all the
observed traffic. Same-origin Vite/Vitest internal requests (`/@vite/`,
`/@fs/`, `/@id/`, `/__vitest_test__/`, `/node_modules/`) are excluded by
default. To allow local static assets or other known unhandled URLs without
disabling the guardrail, pass `{ ignore }`:

```ts
await expect.network().toHaveNoUnhandledRequests({
  ignore: [
    '/images/',
    /^https:\/\/fonts\.googleapis\.com\//,
    (entry) => entry.path.endsWith('.woff2'),
  ],
})
```

String rules match by prefix on `path` (or on `origin + path` when starting
with `http://` or `https://`), `RegExp` rules test against both `path` and
`origin + path`, and predicates receive a read-only
`{ method, origin, path, url }` summary.

## 5. What the mock responded

```ts
import { get } from '@yabbadabbadev/pepito'

await expect(get('/api/products')).toHaveRespondedWith(500)

await expect(get('/api/products')).toHaveRespondedWith({
  status: 200,
  body: { total: 2 },
})
```

A bare number is the shorthand for `{ status }`. The `body`, if given,
matches by subset the same way as in request descriptors — `{ exact: true }`
for strict equality:

```ts
import { get } from '@yabbadabbadev/pepito'
import { ProductListMother } from '../test/mothers/product-list-mother'

await expect(get('/api/products')).toHaveRespondedWith({
  status: 200,
  body: ProductListMother.catalog(),
  exact: true,
})
```

`toHaveRespondedWith` also requires the request to have been intercepted: a
real response via `passthrough()` never counts, even if the status happens
to match.

## 6. Debug a failure

Failure messages carry the full observed traffic and a colored diff
(Vitest's `this.utils`, the same one native matchers use — no new
dependencies):

```
expect(received).toHaveBeenRequested(expected)

Expected: Object {
  "method": "GET",
  "path": "/api/products",
  "searchParams": Object {
    "filter": "chocolate",
  },
}

- Expected
+ Received

  {
    "body": undefined,
    "searchParams": {
-     "filter": "chocolate",
+     "filter": "bread",
    },
  }

Observed traffic:
  GET /api/products?filter=bread → 200 [matched/mocked]
```

(real output, captured without color; in your terminal `- Expected`/`+
Received` arrive in green and red)

To inspect traffic mid-test without failing an assertion, or to wait for
in-flight requests to settle (for example, before a screenshot):

```ts
import { network } from '@yabbadabbadev/pepito'

await fetch('/api/products')
await network.log() // prints method, path, status and flags to console.log
await network.idle() // waits until in-flight requests settle
```

If a failure message doesn't explain what you expected, that's a matcher
defect, not something to work around by hand: failure messages are part of
the product and are tested like any other output (see `CONTRIBUTING.md`).

## 7. Recipes

Task-oriented answers for what `pepito` deliberately doesn't wrap in its own
API: chaining handlers for successive responses, seeding storage before
mounting, the Mothers pattern for fixtures, cross-origin handlers, and
waiting for the network to settle before a screenshot. See
[`docs/recipes.md`](docs/recipes.md).

## About the name

Published on npm as `@yabbadabbadev/pepito`; `pepito` remains the project's
code-name and this directory's name. See `CONTRIBUTING.md` to run the tests
and publish a version, and `ROADMAP.md` for what's out of scope for this
version.

## License

MIT, see [`LICENSE`](LICENSE).
