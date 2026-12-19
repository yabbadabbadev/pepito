import { delay, http, HttpResponse } from 'msw'
import { get, network } from '../src'
import { stripAnsi } from './ansi'
import { expectFailure } from './expect-failure'
import { ProductListMother } from './mothers/product-list-mother'
import { worker } from './setup'

test('a clean suite has no requests without a handler', async () => {
  await fetch('/api/products')

  await expect.network().toHaveNoUnhandledRequests()
})

test('a request without a handler trips the guardrail with its path', async () => {
  await fetch('/api/forgotten')

  const failure = await expectFailure(() =>
    expect.network().toHaveNoUnhandledRequests(),
  )
  expect(failure).toContain('Unhandled requests:')
  expect(failure).toContain('/api/forgotten')
})

test('deliberate passthrough does NOT count as unhandled', async () => {
  await fetch('/api/passthrough')

  await expect.network().toHaveNoUnhandledRequests()
})

test('network.log() prints the formatted traffic to console.log', async () => {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    await fetch('/api/products')

    await network.log()

    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('GET /api/products → 200 [matched/mocked]'),
    )
  } finally {
    spy.mockRestore()
  }
})

test('toHaveNoUnhandledRequests outside expect.network() fails with an instruction', async () => {
  const failure = await expectFailure(() =>
    expect('/api/products').toHaveNoUnhandledRequests(),
  )
  expect(failure).toContain('expect.network()')
})

test('.not.toHaveNoUnhandledRequests() outside expect.network() also fails with an instruction', async () => {
  const failure = await expectFailure(() =>
    expect('/api/products').not.toHaveNoUnhandledRequests(),
  )
  expect(failure).toContain('expect.network()')
})

test('matchers and network.idle() do not hang when vi.useFakeTimers() is active', async () => {
  vi.useFakeTimers()
  try {
    await fetch('/api/products')
    await expect(get('/api/products')).toHaveBeenRequested()
    await network.idle()
  } finally {
    vi.useRealTimers()
  }
})

test('the .not.toHaveNoUnhandledRequests() message carries the negated hint and says the traffic came in clean', async () => {
  await fetch('/api/products')

  const failure = await expectFailure(() =>
    expect.network().not.toHaveNoUnhandledRequests(),
  )

  expect(stripAnsi(failure)).toMatch(/\.not\.toHaveNoUnhandledRequests\(/)
  expect(failure).toContain('the traffic came in clean')
})

test('network.idle() waits for a slow request to close before resolving', async () => {
  worker.use(
    http.get('/api/slow', async () => {
      await delay(200)
      return HttpResponse.json(ProductListMother.empty())
    }),
  )
  void fetch('/api/slow')

  await network.idle()

  await expect(get('/api/slow')).toHaveBeenRequestedTimes(1)
  await expect(get('/api/slow')).toHaveRespondedWith(200)
})

test('network.idle() with the network already calm resolves without throwing', async () => {
  await network.idle()
})

test('toHaveNoUnhandledRequests ignores same-origin Vite/Vitest internals by default', async () => {
  await fetch('/@vite/client')
  await fetch('/node_modules/vite/dist/client/env.mjs')

  await expect.network().toHaveNoUnhandledRequests()
})

test('toHaveNoUnhandledRequests({ ignore }) excludes matching paths while still catching others', async () => {
  await fetch('/images/thumbnails/a.jpeg')

  await expect.network().toHaveNoUnhandledRequests({
    ignore: ['/images/'],
  })

  await fetch('/api/forgotten')

  const failure = await expectFailure(() =>
    expect.network().toHaveNoUnhandledRequests({
      ignore: ['/images/'],
    }),
  )
  expect(failure).toContain('/api/forgotten')
  expect(failure).not.toContain('Unhandled requests:\n  GET /images/')
})

test('toHaveNoUnhandledRequests({ ignore }) accepts RegExp and predicate rules', async () => {
  await fetch('/assets/logo.svg')
  await fetch('/static/photo.png')

  await expect.network().toHaveNoUnhandledRequests({
    ignore: [/^\/assets\//, (entry) => entry.path.endsWith('.png')],
  })
})
