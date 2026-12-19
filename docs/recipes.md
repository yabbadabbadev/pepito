# Recipes

Patterns for tasks that `pepito` deliberately leaves to MSW or the browser
instead of wrapping in a custom API: sequential responses, storage seeding,
fixture builders, cross-origin handlers, and settling the network before
screenshots.

## Different responses across successive calls

Use plain MSW handler chaining. The first matching handler wins, and
`{ once: true }` removes it after one response so subsequent calls fall
through to the next handler:

```tsx
import { http, HttpResponse } from 'msw'
import { get } from '@yabbadabbadev/pepito'
import { mount } from '@yabbadabbadev/pepito/react'
import { App } from '../src/App'
import { ProductListMother } from '../test/mothers/product-list-mother'

test('the second visit already sees the cached catalog', async () => {
  await mount(<App />, {
    network: [
      http.get(
        '/api/products',
        () => HttpResponse.json(ProductListMother.empty()),
        { once: true },
      ),
      http.get('/api/products', () =>
        HttpResponse.json(ProductListMother.catalog()),
      ),
    ],
  })

  await fetch('/api/products') // 1st: the once handler responds and is spent
  await fetch('/api/products') // 2nd: falls through to the handler below
  await fetch('/api/products') // 3rd: keeps hitting the fallback handler

  await expect(get('/api/products')).toHaveBeenRequestedTimes(3)
  await expect(get('/api/products')).toHaveRespondedWith({
    status: 200,
    body: ProductListMother.empty(),
  })
  await expect(get('/api/products')).toHaveRespondedWith({
    status: 200,
    body: ProductListMother.catalog(),
  })
})
```

`setupNetwork()` resets test handlers in `afterEach` via
`worker.resetHandlers()`, so `{ once: true }` handlers start fresh in every
test.

Each `toHaveRespondedWith` matches by content regardless of assertion order.
Asserting the chronological order between identical requests is not yet a
built-in matcher (see [`ROADMAP.md`](../ROADMAP.md)).

For sequences that `{ once: true }` expresses awkwardly (such as three
distinct responses or conditional branching), use a counter closure inside
the test:

```ts
test('three different responses for the same route', async () => {
  let callCount = 0

  await mount(<App />, {
    network: [
      http.get('/api/products', () => {
        callCount += 1
        if (callCount === 1) return HttpResponse.json([], { status: 202 })
        if (callCount === 2) return HttpResponse.json([], { status: 500 })
        return HttpResponse.json(ProductListMother.catalog())
      }),
    ],
  })

  await fetch('/api/products')
  await fetch('/api/products')
  await fetch('/api/products')

  await expect(get('/api/products')).toHaveRespondedWith(202)
  await expect(get('/api/products')).toHaveRespondedWith(500)
})
```

## Seeding `localStorage` and cookies before mounting

Browser storage is real in Vitest browser mode. Seed it directly before
calling `mount` — `setupNetwork()` clears it again in `afterEach`:

```ts
test('the catalog respects the saved filter', async () => {
  localStorage.setItem('favoriteFilter', 'bread')
  document.cookie = 'session=abc'

  const screen = await mount(<App />)

  await expect.element(screen.getByText('filter: bread')).toBeVisible()
})
```

## Fixtures with Object Mothers

For domain payloads, keeping named factories per endpoint response avoids
duplicating literals across handlers and assertions:

```ts
// test/mothers/product-list-mother.ts
interface ProductResponse {
  id: number
  product_name: string
}

const milk = { id: 1, product_name: 'Whole milk' } satisfies ProductResponse
const bread = { id: 2, product_name: 'Country bread' } satisfies ProductResponse

export const ProductListMother = {
  catalog: (): ProductResponse[] => [milk, bread],
  empty: (): ProductResponse[] => [],
}
```

```ts
http.get('/api/products', () => HttpResponse.json(ProductListMother.catalog()))
```

Incidental payloads (`{ ok: true }`) don't need a Mother. `pepito` doesn't
ship fixture helpers — fixture shape belongs to your application.

## Cross-origin APIs

There is no `defaultHost` configuration: the service worker intercepts
cross-origin requests the same way as same-origin ones, so put the host in
the handler URL:

```ts
http.get('https://api.example.com/products', () =>
  HttpResponse.json(ProductListMother.catalog()),
)
// or with a wildcard:
http.get('*/products', () => HttpResponse.json(ProductListMother.catalog()))

// Assert with the full URL to pin the origin, or '/products' to match any origin:
await expect(get('https://api.example.com/products')).toHaveBeenRequested()
```

`mount({ path })`, by contrast, requires a same-origin URI starting with `/`
because it updates the test document's URL via `history.pushState`.

## Waiting for the network before screenshots

`toMatchScreenshot`'s stabilizer waits for the frame to stop changing, but a
static `<p>Loading…</p>` is also a stable frame. If a request is slow,
capturing immediately after `mount` can lock in the loading screen as the
baseline.

Call `network.idle()` first to wait for in-flight requests to settle with
the same two-observation check used by the negated matchers:

```tsx
import { network } from '@yabbadabbadev/pepito'
import { mount } from '@yabbadabbadev/pepito/react'
import { App } from '../src/App'

test('the catalog does not change visually', async () => {
  const screen = await mount(<App />)

  await network.idle()

  await expect.element(screen.getByRole('main')).toMatchScreenshot('catalog')
})
```
