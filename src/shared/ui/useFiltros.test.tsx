import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { elegirFilasPorPagina } from './filasPorPagina'
import type { Filtro } from './filtros'
import { useFiltros } from './useFiltros'

type Parametro = 'placa' | 'estado' | 'exento' | 'desde' | 'hasta' | 'vehiculo'

const FILTROS: Filtro<Parametro>[] = [
  { tipo: 'busqueda', param: 'placa', etiqueta: 'Buscar por placa' },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    opciones: [{ valor: 'IDLE', etiqueta: 'Disponible' }],
  },
  { tipo: 'siNo', param: 'exento', etiqueta: 'Con exención', secundario: true },
  { tipo: 'rango', desde: 'desde', hasta: 'hasta', etiqueta: 'Fecha', secundario: true },
  {
    tipo: 'lista',
    param: 'vehiculo',
    etiqueta: 'Vehículo',
    nombreDe: (id) => (id === 'v1' ? 'PBA-0001' : undefined),
    control: () => null,
  },
]

function montar(ruta = '/x') {
  let router!: ReturnType<typeof createMemoryRouter>
  const envoltura = ({ children }: { children: ReactNode }) => {
    const rutas: RouteObject[] = [{ path: '/x', element: children }]
    router ??= createMemoryRouter(rutas, { initialEntries: [ruta] })
    return <RouterProvider router={router} />
  }
  const { result } = renderHook(() => useFiltros(FILTROS), { wrapper: envoltura })
  return { result, direccion: () => router.state.location.search, router: () => router }
}

describe('useFiltros', () => {
  afterEach(() => localStorage.clear())

  it('lee la dirección e ignora lo que no existe', () => {
    const { result } = montar(
      '/x?estado=NADA&exento=quizas&desde=2026-02-31&hasta=manana&vehiculo=v1&placa=%20PBA%20',
    )

    expect(result.current.valores).toEqual({
      placa: 'PBA',
      estado: null,
      exento: null,
      desde: null,
      hasta: null,
      vehiculo: 'v1',
    })
    expect(result.current.aplicados.map((a) => a.texto)).toEqual(['Vehículo: PBA-0001'])
    expect(result.current.texto).toBe('PBA')
  })

  it('escribe cada filtro aplicado como se lee', () => {
    const { result } = montar('/x?estado=IDLE&exento=si&desde=2026-12-01&hasta=2026-12-31')

    expect(result.current.aplicados.map((a) => a.texto)).toEqual([
      'Estado: Disponible',
      'Con exención',
      'Fecha: 01/12/2026 a 31/12/2026',
    ])
  })

  it('un rango imposible se explica y no se le pide al servidor', () => {
    const { result } = montar('/x?desde=2026-12-31&hasta=2026-12-01')

    expect(result.current.valores.desde).toBeNull()
    expect(result.current.valores.hasta).toBeNull()
    expect(result.current.fechas).toEqual({ desde: '2026-12-31', hasta: '2026-12-01' })
    expect(result.current.errores.desde).toBe('La fecha final es anterior a la inicial.')
    expect(result.current.aplicados.map((a) => a.texto)).toEqual(['Fecha: rango no válido'])
  })

  it('cambiar un filtro vuelve a la página 1 sin tocar parámetros ajenos, y apila', async () => {
    const { result, direccion, router } = montar('/x?otro=1&pagina=3')
    expect(result.current.pagina).toBe(2)

    act(() => result.current.cambiar({ estado: 'IDLE' }))

    await waitFor(() => expect(direccion()).toBe('?otro=1&estado=IDLE'))
    expect(router().state.historyAction).toBe('PUSH')
  })

  it('la búsqueda espera a que se deje de teclear y reemplaza la entrada', async () => {
    const { result, direccion, router } = montar()

    act(() => result.current.escribir('PB'))
    expect(direccion()).toBe('')

    await waitFor(() => expect(direccion()).toBe('?placa=PB'))
    expect(router().state.historyAction).toBe('REPLACE')
  })

  it('limpiar quita todo lo propio, también lo escrito sin buscar todavía', async () => {
    const { result, direccion } = montar('/x?otro=1&estado=IDLE&desde=2026-12-01&pagina=2')
    act(() => result.current.escribir('PB'))

    act(() => result.current.limpiar())

    await waitFor(() => expect(direccion()).toBe('?otro=1'))
    expect(result.current.texto).toBe('')
    expect(result.current.hayFiltros).toBe(false)
  })

  it('al cambiar las filas por página conserva la primera que se veía', async () => {
    const { direccion } = montar('/x?pagina=6')

    act(() => elegirFilasPorPagina(25))

    await waitFor(() => expect(direccion()).toBe('?pagina=3'))
    act(() => elegirFilasPorPagina(10))
  })
})
