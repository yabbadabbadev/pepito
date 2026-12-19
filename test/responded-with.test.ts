import { http, HttpResponse } from 'msw'
import { get } from '../src'
import { stripAnsi } from './ansi'
import { expectFailure } from './expect-failure'
import { worker } from './setup'
import { ProductListMother } from './mothers/product-list-mother'

test('matches by status alone', async () => {
  worker.use(
    http.get('/api/broken', () => HttpResponse.json(null, { status: 500 })),
  )
  await fetch('/api/broken')

  await expect(get('/api/broken')).toHaveRespondedWith(500)
})

test('matches by status and a subset of the response body', async () => {
  await fetch('/api/products')

  await expect(get('/api/products')).toHaveRespondedWith({
    status: 200,
    body: ProductListMother.catalog(),
  })
})

test('matches by subset when the response body is an object, not an array', async () => {
  worker.use(
    http.get('/api/product/1', () =>
      HttpResponse.json({
        id: 1,
        product_name: 'Whole milk',
        stock: 42,
        updated_at: '2026-08-13',
      }),
    ),
  )
  await fetch('/api/product/1')

  await expect(get('/api/product/1')).toHaveRespondedWith({
    status: 200,
    body: { product_name: 'Whole milk' },
  })
})

test('the .not.toHaveRespondedWith() message carries the negated hint, not the positive one', async () => {
  await fetch('/api/products')

  const failure = await expectFailure(() =>
    expect(get('/api/products')).not.toHaveRespondedWith(200),
  )

  expect(stripAnsi(failure)).toMatch(/\.not\.toHaveRespondedWith\(/)
  expect(failure).toContain('Not expected:')
})

test('a real response via passthrough does NOT count: it requires an intercepted one', async () => {
  await fetch('/api/passthrough') // the real network responds (Vite's 404)

  const failure = await expectFailure(() =>
    expect(get('/api/passthrough')).toHaveRespondedWith(404),
  )
  expect(failure).toContain('toHaveRespondedWith')
})

test('the wrong status shows the response diff', async () => {
  await fetch('/api/products')

  const failure = await expectFailure(() =>
    expect(get('/api/products')).toHaveRespondedWith(201),
  )
  expect(failure).toContain('Expected: ') // the positive label
  expect(failure).toContain('- Expected')
  expect(failure).toContain('201')
  expect(failure).toContain('200')
  const diffSection = failure.slice(failure.indexOf('- Expected'))
  expect(diffSection).not.toContain('body')
})

test('a nested body that does not match shows which field changed, not two unrelated blocks', async () => {
  await fetch('/api/products')

  const failure = await expectFailure(() =>
    expect(get('/api/products')).toHaveRespondedWith({
      status: 200,
      body: [
        { id: 1, product_name: 'Whole milk' },
        { id: 2, product_name: 'Rye bread' },
      ],
    }),
  )
  // Both product names have to appear: the diff compares value against
  // value in the same field (`body` on both sides), not two unrelated
  // blocks (`body` disappears, `responseBody` appears).
  expect(failure).toContain('Country bread') // the real value, untouched
  expect(failure).toContain('Rye bread') // the expected value, which didn't match
  expect(failure).not.toContain('responseBody')
})
