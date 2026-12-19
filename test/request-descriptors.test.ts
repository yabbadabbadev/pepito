import {
  del,
  get,
  patch,
  post,
  put,
  query,
  request,
} from '../src/request-descriptors'

test('each builder delegates to request with its HTTP verb', () => {
  const builders = [
    [get, 'GET'],
    [post, 'POST'],
    [put, 'PUT'],
    [patch, 'PATCH'],
    [del, 'DELETE'],
    [query, 'QUERY'],
  ] as const

  for (const [builder, method] of builders) {
    expect(builder('/api/products', { exact: true })).toEqual({
      method,
      path: '/api/products',
      exact: true,
    })
  }
})

test('request is the escape hatch for any method, with no options', () => {
  expect(request('OPTIONS', '/api/products')).toEqual({
    method: 'OPTIONS',
    path: '/api/products',
  })
})

test('an absolute http(s) URL is split into origin and pathname', () => {
  expect(get('https://tiles.openfreemap.org/styles/positron')).toEqual({
    method: 'GET',
    origin: 'https://tiles.openfreemap.org',
    path: '/styles/positron',
  })
})

test('inline query params on an absolute URL are parsed and merged with options.searchParams', () => {
  expect(
    get('https://api.example.invalid/products?filter=bread&page=1', {
      searchParams: { page: '2', sort: 'asc' },
    }),
  ).toEqual({
    method: 'GET',
    origin: 'https://api.example.invalid',
    path: '/products',
    searchParams: { filter: 'bread', page: '2', sort: 'asc' },
  })
})

test('inline query params on an absolute URL work without options.searchParams', () => {
  expect(get('http://api.example.invalid:8080/items?tag=fresh')).toEqual({
    method: 'GET',
    origin: 'http://api.example.invalid:8080',
    path: '/items',
    searchParams: { tag: 'fresh' },
  })
})

test('inline query params on a relative path are parsed and merged with options.searchParams', () => {
  expect(get('/api/products?filter=bread')).toEqual({
    method: 'GET',
    path: '/api/products',
    searchParams: { filter: 'bread' },
  })

  expect(
    get('/api/products?filter=bread&page=1', {
      searchParams: { page: '2', sort: 'asc' },
    }),
  ).toEqual({
    method: 'GET',
    path: '/api/products',
    searchParams: { filter: 'bread', page: '2', sort: 'asc' },
  })
})

test('request normalizes the HTTP method to uppercase', () => {
  expect(request('get', '/api/products')).toEqual({
    method: 'GET',
    path: '/api/products',
  })
  expect(request('patch', '/api/products/1')).toEqual({
    method: 'PATCH',
    path: '/api/products/1',
  })
})
