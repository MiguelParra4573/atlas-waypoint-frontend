import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PaginaConfiguracion } from './PaginaConfiguracion'
import { SeccionContext } from './seccionActual'

describe('PaginaConfiguracion', () => {
  it('pinta migas, título, subtítulo, acciones y contenido', () => {
    render(
      <SeccionContext
        value={{ etiqueta: 'Vehículos', grupo: 'Flota', tono: 'flota', permiso: 'GESTIONAR_FLOTA' }}
      >
        <PaginaConfiguracion
          subtitulo="128 vehículos"
          acciones={<button type="button">Nuevo</button>}
        >
          <p>contenido</p>
        </PaginaConfiguracion>
      </SeccionContext>,
    )

    expect(screen.getByRole('navigation', { name: 'Migas de pan' })).toHaveTextContent(
      'Configuración / Flota / Vehículos',
    )
    expect(screen.getByText('Flota')).toHaveAttribute('data-tono', 'flota')
    expect(screen.getByRole('heading', { name: 'Vehículos' })).toBeInTheDocument()
    expect(screen.getByText('128 vehículos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuevo' })).toBeInTheDocument()
    expect(screen.getByText('contenido')).toBeInTheDocument()
  })

  it('fuera del layout falla con un mensaje claro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => render(<PaginaConfiguracion />)).toThrow('ConfigLayout')
  })
})
