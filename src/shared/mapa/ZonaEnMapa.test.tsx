import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { descripcionDeZona, type ZonaDibujada } from './zona'
import { ZonaEnMapa } from './ZonaEnMapa'

interface Trazo {
  pathOptions: { className: string; weight: number; dashArray?: string }
  eventHandlers?: { click: () => void }
  children: ReactNode
}

vi.mock('react-leaflet', () => ({
  Polygon: ({ pathOptions, eventHandlers, children }: Trazo) => (
    <div
      data-testid="trazo"
      data-clase={pathOptions.className}
      data-trazos={pathOptions.dashArray}
      onClick={eventHandlers?.click}
    >
      {children}
    </div>
  ),
  Marker: (p: { position: number[]; icon: { options: { className: string; html: string } } }) => (
    <div
      data-testid="marca"
      data-en={p.position.map((n) => n.toFixed(2)).join()}
      data-clase={p.icon.options.className}
      data-html={p.icon.options.html}
    />
  ),
  Tooltip: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

const ZONA: ZonaDibujada = {
  name: 'La Marín',
  polygon: [
    { lat: -0.1, lon: -78.4 },
    { lat: -0.2, lon: -78.4 },
    { lat: -0.3, lon: -78.7 },
  ],
  purpose: 'RISK',
  active: true,
  speedLimitKmh: 30,
  vehiclesInside: 1,
}

describe('ZonaEnMapa', () => {
  it('pinta el contorno con su propósito, el icono en el centro y sus datos', () => {
    const onClic = vi.fn()
    render(<ZonaEnMapa zona={ZONA} onClic={onClic} />)

    const trazo = screen.getByTestId('trazo')
    expect(trazo).toHaveAttribute('data-clase', 'zona zona--RISK')
    expect(trazo).toHaveTextContent('La MarínRiesgo · 30 km/h · 1 vehículo dentro')
    const marca = screen.getByTestId('marca')
    expect(marca).toHaveAttribute('data-en', '-0.20,-78.50')
    expect(marca).toHaveAttribute('data-clase', 'zona-marca zona--RISK')
    expect(marca.dataset['html']).toContain('i-alert')
    fireEvent.click(trazo)
    expect(onClic).toHaveBeenCalledOnce()
  })

  it('inactiva va a trazos y sin contar vehículos', () => {
    render(<ZonaEnMapa zona={{ ...ZONA, active: false, vehiclesInside: null }} />)

    expect(screen.getByTestId('trazo')).toHaveAttribute('data-trazos', '6 6')
    expect(screen.getByTestId('marca').dataset['clase']).toContain('zona--inactiva')
  })

  it('sin límite ni ocupación solo dice el propósito', () => {
    const zona = { ...ZONA, purpose: 'OTHER', speedLimitKmh: null, vehiclesInside: null }

    expect(descripcionDeZona(zona)).toBe('Otra')
    expect(descripcionDeZona({ ...zona, vehiclesInside: 0 })).toBe('Otra · 0 vehículos dentro')
  })
})
