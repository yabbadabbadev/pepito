import { h, defineComponent } from 'vue'
import { http, HttpResponse } from 'msw'
import { mount } from '../src/vue'
import { get } from '../src'
import './setup'

const HelloWorld = defineComponent({
  props: {
    name: {
      type: String,
      default: 'Vue',
    },
  },
  setup(props) {
    return () => h('p', null, `Hello from ${props.name}`)
  },
})

test('vue mount renders the component', async () => {
  const screen = await mount(HelloWorld)
  await expect.element(screen.getByText('Hello from Vue')).toBeVisible()
})

test('vue mount forwards renderOptions and path', async () => {
  const screen = await mount(HelloWorld, {
    path: '/vue-route',
    renderOptions: { props: { name: 'Pepito' } },
  })

  expect(location.pathname).toBe('/vue-route')
  await expect.element(screen.getByText('Hello from Pepito')).toBeVisible()
})

test('vue mount with network handlers', async () => {
  const screen = await mount(HelloWorld, {
    network: [http.get('/api/data', () => HttpResponse.json({ ok: true }))],
  })

  await expect.element(screen.getByText('Hello from Vue')).toBeVisible()

  await fetch('/api/data')
  await expect(get('/api/data')).toHaveRespondedWith(200)
})
