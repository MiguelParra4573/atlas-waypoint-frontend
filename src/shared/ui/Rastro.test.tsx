import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { useVolver } from './origen'
import { Rastro } from './Rastro'

function Volvedor() {
  const volver = useVolver({ a: '/flota', destino: 'Torre de control' })
  return <p>{`${volver.destino} | ${volver.a} | ${volver.pasos ?? 0}`}</p>
}

function abrir(ruta: string) {
  const router = createMemoryRouter(
    [{ element: <Rastro />, children: [{ path: '*', element: <Volvedor /> }] }],
    { initialEntries: [ruta] },
  )
  render(<RouterProvider router={router} />)
  const ir = (a: string | number, opciones?: { replace: boolean }) =>
    act(async () => {
      await (typeof a === 'number' ? router.navigate(a) : router.navigate(a, opciones))
    })
  return { router, ir }
}

const se = (texto: string) => expect(screen.getByText(texto)).toBeInTheDocument()

describe('volver a la pantalla de origen', () => {
  afterEach(() => sessionStorage.clear())

  it('por enlace directo lleva al destino por omisión', () => {
    abrir('/vehiculos/v1')
    se('Torre de control | /flota | 0')
  })

  it('recuerda la pantalla de la que se llegó, con sus filtros', async () => {
    const { ir } = abrir('/alertas')
    await ir('/alertas?gravedad=HIGH')
    await ir('/vehiculos/v1')
    se('Alertas | /alertas?gravedad=HIGH | 1')
  })

  it('las entradas apiladas en la misma pantalla se saltan', async () => {
    const { ir } = abrir('/flota')
    await ir('/alertas?estado=ACTIVE')
    await ir('/alertas?estado=ACTIVE&gravedad=LOW')
    await ir('/alertas?estado=ACTIVE&gravedad=LOW&placa=P', { replace: true })
    se('Torre de control | /flota | 2')
  })

  it('al ir atrás y adelante conserva el origen de cada entrada', async () => {
    const { ir } = abrir('/alertas')
    await ir('/vehiculos/v1')
    await ir(-1)
    se('Torre de control | /flota | 0')
    await ir(1)
    se('Alertas | /alertas | 1')
  })

  it('una pantalla a la que no se vuelve deja el destino por omisión', async () => {
    const { ir } = abrir('/login')
    await ir('/vehiculos/v1')
    se('Torre de control | /flota | 0')
  })
})
