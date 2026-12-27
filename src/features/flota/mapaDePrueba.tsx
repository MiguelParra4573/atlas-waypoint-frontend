import type { ReactNode } from 'react'
import { vi } from 'vitest'

/**
 * Doble de `react-leaflet` para jsdom, que no dibuja mapas: cada círculo es un botón con sus
 * mismos eventos, y el mapa solo apunta lo que se le pide.
 */
export const mapaFalso = {
  getZoom: vi.fn(() => 12),
  getSize: () => ({ x: 900, y: 600 }),
  getContainer: () => document.createElement('div'),
  invalidateSize: () => {},
  project: ([lat, lon]: [number, number]) => ({ x: lon * 1000, y: lat * 1000 }),
  unproject: ([x, y]: [number, number]) => ({ lat: y / 1000, lng: x / 1000 }),
  latLngToContainerPoint: () => ({ x: 200, y: 300 }),
  flyTo: vi.fn(),
  setView: vi.fn(),
  on: () => {},
  off: () => {},
}

interface Circulo {
  center: [number, number]
  radius: number
  interactive?: boolean
  eventHandlers?: { click?: () => void; mouseover?: () => void; mouseout?: () => void }
  children?: ReactNode
}

export const reactLeafletFalso = {
  useMap: () => mapaFalso,
  MapContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  LayersControl: () => null,
  ZoomControl: () => null,
  Pane: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Tooltip: ({ children, permanent }: { children: ReactNode; permanent?: boolean }) => (
    <span data-testid={permanent ? 'placa-fija' : 'placa'}>{children}</span>
  ),
  CircleMarker: function CircleMarker({
    center,
    radius,
    interactive,
    eventHandlers,
    children,
  }: Circulo) {
    const id = `${center[0]} radio ${radius}`
    if (interactive === false) return <span data-testid={`aro ${center[0]}`} />
    return (
      <div>
        <button
          type="button"
          data-testid={`circulo ${id}`}
          onMouseOver={eventHandlers?.mouseover}
          onMouseOut={eventHandlers?.mouseout}
          onClick={eventHandlers?.click}
        />
        {children}
      </div>
    )
  },
}
