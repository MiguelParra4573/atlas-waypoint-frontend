import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CabeceraPagina } from './CabeceraPagina'
import type { Volver } from './origen'

type Aviso = (entradas: Partial<IntersectionObserverEntry>[]) => void
let avisar: Aviso = () => {}

function simularObservador() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(aviso: Aviso) {
        avisar = aviso
      }
      observe() {}
      disconnect() {}
    },
  )
}

const desplazar = (fuera: boolean, top = -100) =>
  act(() => avisar([{ isIntersecting: !fuera, boundingClientRect: { top } as DOMRectReadOnly }]))

function abrir(volver?: Volver) {
  const router = createMemoryRouter(
    [
      { path: '/antes', element: <p>Antes</p> },
      {
        path: '/ficha',
        element: (
          <CabeceraPagina
            volver={volver}
            titulo="PBA-0003"
            detalle="Camión"
            estado={<span>Activo</span>}
            acciones={<button type="button">Ver en el mapa</button>}
          />
        ),
      },
    ],
    { initialEntries: ['/antes?x=1', '/ficha'], initialIndex: 1 },
  )
  const vista = render(<RouterProvider router={router} />)
  return { router, ...vista }
}

const barra = (contenedor: HTMLElement) => contenedor.querySelector('.cabpag__barra')

describe('CabeceraPagina', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('pinta título, estado, detalle, acciones y el enlace para volver', () => {
    abrir({ a: '/flota', destino: 'Torre de control' })

    expect(screen.getByRole('heading', { level: 1, name: 'PBA-0003' })).toBeInTheDocument()
    expect(screen.getByText('Camión')).toBeInTheDocument()
    expect(screen.getByText('Activo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver en el mapa' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torre de control' })).toHaveAttribute('href', '/flota')
  })

  it('con pasos, volver retrocede en el historial en vez de apilar', async () => {
    const { router } = abrir({ a: '/antes?x=1', destino: 'Alertas', pasos: 1 })

    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Alertas' }))
    })

    expect(router.state.location.search).toBe('?x=1')
    expect(router.state.historyAction).toBe('POP')
  })

  it('al salir de la vista aparece la barra compacta, fuera del teclado y del lector', () => {
    simularObservador()
    const { container } = abrir({ a: '/flota', destino: 'Torre de control' })
    expect(barra(container)).toBeNull()

    desplazar(true)

    expect(barra(container)).toHaveTextContent('Torre de controlPBA-0003Activo')
    expect(barra(container)).toHaveAttribute('aria-hidden', 'true')
    expect(barra(container)!.querySelector('a')).toHaveAttribute('tabindex', '-1')
    expect(screen.getAllByRole('link', { name: 'Torre de control' })).toHaveLength(1)

    desplazar(false)
    expect(barra(container)).toBeNull()
  })

  it('sin volver no hay barra compacta', () => {
    simularObservador()
    avisar = () => {}
    const { container } = abrir()

    expect(container.querySelector('.cabpag__fija')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
