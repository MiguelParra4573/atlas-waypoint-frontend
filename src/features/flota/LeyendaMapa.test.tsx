import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LeyendaMapa } from './LeyendaMapa'

const zonas = { propositos: [], visibles: true, mostrar: () => {} }

describe('LeyendaMapa', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('hasta 1440 px empieza plegada y se despliega con su botón', () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: consulta === '(max-width: 1440px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<LeyendaMapa conBajas={false} zonas={zonas} />)
    const boton = screen.getByRole('button', { name: 'Leyenda' })
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Sin señal')).not.toBeInTheDocument()

    fireEvent.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Sin señal')).toBeInTheDocument()
  })

  it('en pantallas mayores empieza abierta y se puede plegar', () => {
    vi.stubGlobal('matchMedia', undefined)
    render(<LeyendaMapa conBajas={false} zonas={zonas} />)
    expect(screen.getByText('Sin señal')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Leyenda' }))
    expect(screen.queryByText('Sin señal')).not.toBeInTheDocument()
  })
})
