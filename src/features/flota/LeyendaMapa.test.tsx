import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LeyendaMapa } from './LeyendaMapa'

const zonas = { propositos: [], visibles: true, mostrar: () => {} }

describe('LeyendaMapa', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('en el celular empieza plegada y se despliega con su botón', () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: consulta === '(max-width: 600px)',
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

  it('en pantallas mayores se ve entera, sin botón', () => {
    render(<LeyendaMapa conBajas={false} zonas={zonas} />)
    expect(screen.getByText('Sin señal')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
