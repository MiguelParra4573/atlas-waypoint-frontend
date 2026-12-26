import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diferida } from './diferida'

function Informe() {
  return <h1>Informe</h1>
}

function abrirConLayout(Pagina: ReturnType<typeof diferida>) {
  const router = createMemoryRouter([
    {
      element: (
        <>
          <Link to="/informe">Ir al informe</Link>
          <Outlet />
        </>
      ),
      children: [
        { index: true, element: <h1>Inicio</h1> },
        { path: 'informe', element: <Pagina /> },
      ],
    },
  ])
  render(<RouterProvider router={router} />)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('diferida', () => {
  it('no descarga nada hasta que la página se muestra', () => {
    const cargar = vi.fn(() => Promise.resolve(Informe))

    abrirConLayout(diferida(cargar))

    expect(cargar).not.toHaveBeenCalled()
  })

  it('al navegar muestra la carga sin quitar el layout y luego la página', async () => {
    let resolver!: (pagina: typeof Informe) => void
    const promesa = new Promise<typeof Informe>((r) => (resolver = r))
    abrirConLayout(diferida(() => promesa))

    fireEvent.click(screen.getByRole('link', { name: 'Ir al informe' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Cargando página')
    expect(screen.getByRole('link', { name: 'Ir al informe' })).toBeInTheDocument()

    resolver(Informe)

    expect(await screen.findByRole('heading', { name: 'Informe' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('si la descarga falla avisa y solo recarga cuando se pide', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const cargar = vi.fn(() => Promise.reject(new Error('Failed to fetch dynamic import')))
    abrirConLayout(diferida(cargar))

    fireEvent.click(screen.getByRole('link', { name: 'Ir al informe' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar la página')
    expect(screen.getByRole('link', { name: 'Ir al informe' })).toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Recargar' }))

    expect(reload).toHaveBeenCalledOnce()
    expect(cargar).toHaveBeenCalledOnce()
  })
})
