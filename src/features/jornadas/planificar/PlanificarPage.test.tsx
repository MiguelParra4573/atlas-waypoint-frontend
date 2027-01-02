import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { JornadasPage } from '../JornadasPage'
import { PlanificarPage } from './PlanificarPage'
import type { FilaEnviada, Lista, ResultadoFila } from './planificarApi'

const CENTRO = {
  id: 'c1',
  name: 'Bodega Norte',
  lat: -0.1,
  lon: -78.4,
  address: null,
  active: true,
}
const LUGAR = { lat: -0.2, lon: -78.5, text: 'Avenida Uno N1-2, Quito' }

const linea = (code: string, address: string, kg = '10') =>
  ['4/1/2027', 'PBA-1234', code, 'Ana', address, kg].join('\t')
const LISTA = [linea('PQ-1', 'Calle Lista'), linea('', 'Av Uno'), linea('PQ-3', 'av  uno')].join(
  '\n',
)

/** El servidor de mentira: sin código es error; «uno» sin coordenadas, dirección por ubicar. */
function revisarFila(f: FilaEnviada, index: number): ResultadoFila {
  const errors = f.code ? [] : [{ field: 'code', message: 'Falta el código' }]
  const dudosa = f.lat === undefined && /uno/i.test(f.address)
  const location = dudosa ? null : { lat: f.lat ?? -0.3, lon: f.lon ?? -78.6, text: f.address }
  return {
    index,
    status: errors.length > 0 ? 'ERROR' : dudosa ? 'UNRESOLVED' : 'OK',
    errors,
    location,
    candidates: dudosa ? [LUGAR] : [],
  }
}

let revisiones: Lista[]
let guardados: Lista[]
let alGuardar: () => Response

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-02T15:00:00Z') })
  vi.stubGlobal('fetch', fetchMock)
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', 'GESTIONAR_ENTREGAS']))
  revisiones = []
  guardados = []
  alGuardar = () => respuestaJson([], 201)
  fetchMock.mockImplementation((url, init) => {
    const ruta = String(url)
    if (ruta.includes('/distribution-centers')) {
      return Promise.resolve(respuestaJson({ items: [CENTRO], page: 0, size: 200, total: 1 }))
    }
    if (ruta.endsWith('/workdays/preview')) {
      const lista = JSON.parse(String(init?.body)) as Lista
      revisiones.push(lista)
      return Promise.resolve(
        respuestaJson({
          rows: lista.rows.map(revisarFila),
          vehicles: [
            {
              plate: 'PBA-1234',
              date: '2027-01-04',
              totalKg: 1200,
              capacityKg: 1000,
              excessKg: 200,
              existingWorkdayId: 'w1',
            },
          ],
        }),
      )
    }
    if (ruta.endsWith('/workdays/bulk')) {
      guardados.push(JSON.parse(String(init?.body)) as Lista)
      return Promise.resolve(alGuardar())
    }
    return Promise.resolve(respuestaJson([]))
  })
})

afterEach(() => {
  useSessionStore.getState().clear()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function abrir() {
  const router = createMemoryRouter(
    [
      { path: '/jornadas', element: <JornadasPage /> },
      { path: '/jornadas/planificar', element: <PlanificarPage /> },
    ],
    { initialEntries: ['/jornadas/planificar'] },
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const cuadro = () => screen.getByRole('textbox', { name: /Pega las filas/ })
const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre })
const codigos = () =>
  within(screen.getByRole('list', { name: 'Paquetes' }))
    .getAllByRole('heading')
    .map((h) => h.textContent)

async function pegarYRevisar(texto = LISTA) {
  const router = abrir()
  await screen.findByRole('option', { name: 'Bodega Norte' })
  fireEvent.change(cuadro(), { target: { value: texto } })
  fireEvent.click(boton('Revisar'))
  await screen.findByRole('list', { name: 'Paquetes' })
  return router
}

it('revisa la lista, pone primero los problemas y los totales filtran', async () => {
  await pegarYRevisar()

  expect(revisiones[0]).toMatchObject({
    centerId: 'c1',
    rows: [{ date: '2027-01-04', plate: 'PBA-1234', cargoKg: '10' }, {}, {}],
  })
  expect(codigos()).toEqual([
    'Fila 2 PBA-1234 · ',
    'Fila 3 PBA-1234 · PQ-3',
    'Fila 1 PBA-1234 · PQ-1',
  ])
  expect(screen.getByRole('heading', { name: /3 paquetes en 1 ruta/ })).toHaveFocus()
  expect(screen.getByRole('textbox', { name: 'Código' })).toHaveAccessibleDescription(
    'Falta el código',
  )
  expect(screen.getByText('Se pasa 200 kg de peso')).toBeVisible()
  expect(screen.getByText('Se sumará al borrador que ya existe')).toBeVisible()
  expect(boton('Guardar 1 ruta en borrador')).toBeDisabled()
  expect(boton('Guardar 1 ruta en borrador')).toHaveAccessibleDescription(
    'Falta resolver 1 fila con errores y 1 por ubicar.',
  )

  const totales = within(screen.getByRole('list', { name: 'Filas por resultado' }))
  fireEvent.click(totales.getByRole('button', { name: /Por ubicar/ }))
  expect(codigos()).toEqual(['Fila 3 PBA-1234 · PQ-3'])
  fireEvent.click(totales.getByRole('button', { name: /Por ubicar/ }))
  expect(codigos()).toHaveLength(3)
})

it('corrige, elige un lugar para la misma dirección, guarda y avisa en el día de la ruta', async () => {
  const router = await pegarYRevisar()

  fireEvent.change(screen.getByRole('textbox', { name: 'Código' }), {
    target: { value: 'PQ-2' },
  })
  expect(screen.getByText('Vuelve a revisar: hay cambios sin revisar.')).toBeVisible()
  const lugares = within(screen.getByRole('list', { name: 'Lugares posibles para la fila 3' }))
  fireEvent.click(lugares.getByRole('button', { name: LUGAR.text }))
  // Las dos filas con la misma dirección escrita quedan ubicadas, sin volver a preguntar.
  expect(screen.getAllByText(`Ubicada en: ${LUGAR.text}`)).toHaveLength(2)

  fireEvent.click(boton('Revisar de nuevo'))
  await waitFor(() => expect(boton('Guardar 1 ruta en borrador')).toBeEnabled())
  expect(revisiones[1]?.rows[1]).toMatchObject({ code: 'PQ-2', lat: -0.2, lon: -78.5 })

  fireEvent.click(boton('Guardar 1 ruta en borrador'))
  fireEvent.click(screen.getByRole('button', { name: /Guard/ }))

  expect(await screen.findByText('Guardamos 1 ruta en borrador')).toBeVisible()
  expect(router.state.location.search).toBe('?dia=2027-01-04')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(guardados).toHaveLength(1)
  expect(guardados[0]?.rows.every((r) => r.lat !== undefined)).toBe(true)
})

it('un 422 al guardar vuelve a su fila', async () => {
  alGuardar = () =>
    respuestaJson({ errors: [{ field: 'rows[0].address', message: 'Fuera de Ecuador' }] }, 422)
  await pegarYRevisar(linea('PQ-1', 'Calle Lista'))

  fireEvent.click(boton('Guardar 1 ruta en borrador'))

  expect(await screen.findByText('Fuera de Ecuador')).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'Dirección' })).toHaveValue('Calle Lista')
  expect(boton('Guardar 1 ruta en borrador')).toBeDisabled()
})

it('un 409 lo dice y vuelve a revisar', async () => {
  alGuardar = () => respuestaJson({}, 409)
  await pegarYRevisar(linea('PQ-1', 'Calle Lista'))

  fireEvent.click(boton('Guardar 1 ruta en borrador'))

  expect(await screen.findByText(/Otra persona guardó cambios/)).toBeVisible()
  await waitFor(() => expect(revisiones).toHaveLength(2))
  await waitFor(() => expect(boton('Guardar 1 ruta en borrador')).toBeEnabled())
})

it('quitar una fila pide volver a revisar y deja el foco en la siguiente', async () => {
  await pegarYRevisar()

  fireEvent.click(boton('Quitar la fila 2'))

  expect(codigos()).toHaveLength(2)
  expect(screen.getByRole('heading', { name: /Fila 3/ })).toHaveFocus()
  expect(boton('Revisar de nuevo')).toBeEnabled()
})

it('no deja salir con trabajo sin guardar sin preguntar', async () => {
  const router = abrir()
  await screen.findByRole('option', { name: 'Bodega Norte' })
  fireEvent.change(cuadro(), { target: { value: LISTA } })

  fireEvent.click(screen.getByRole('link', { name: 'Jornadas' }))
  const dialogo = await screen.findByRole('alertdialog', { name: 'Hay una lista sin guardar' })
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Seguir aquí' }))

  expect(router.state.location.pathname).toBe('/jornadas/planificar')
  expect(cuadro()).toHaveValue(LISTA)
})

it('con 500 filas solo pinta una página', async () => {
  await pegarYRevisar(
    Array.from({ length: 500 }, (_, i) => linea(`PQ-${i}`, 'Calle Lista')).join('\n'),
  )

  expect(codigos()).toHaveLength(10)
  expect(screen.getByText('1–10 de 500')).toBeVisible()
})
