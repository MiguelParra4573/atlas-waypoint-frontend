import { describe, expect, it } from 'vitest'
import { leerProveedor } from './proveedor'

describe('leerProveedor', () => {
  it('sin variables usa OpenStreetMap', () => {
    const p = leerProveedor({})
    expect(p.base.url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png')
    expect(p.base.attribution).toContain('OpenStreetMap')
    expect(p.base.tileSize).toBe(256)
    expect(p.base.zoomOffset).toBe(0)
    expect(p.trafico).toBeNull()
  })

  it('reemplaza {key} con la clave', () => {
    const p = leerProveedor({
      VITE_MAPA_TESELAS_URL: 'https://t.example/{z}/{x}/{y}.png?key={key}',
      VITE_MAPA_CLAVE: 'a b',
    })
    expect(p.base.url).toBe('https://t.example/{z}/{x}/{y}.png?key=a%20b')
  })

  it('respeta una URL con la clave incrustada', () => {
    const url = 'https://t.example/{z}/{x}/{y}.png?key=abc'
    expect(leerProveedor({ VITE_MAPA_TESELAS_URL: url }).base.url).toBe(url)
  })

  it('512 aplica zoomOffset -1 y zoom máximo configurable', () => {
    const p = leerProveedor({
      VITE_MAPA_TESELAS_URL: 'https://t.example/{z}/{x}/{y}',
      VITE_MAPA_TAMANO_TESELA: '512',
      VITE_MAPA_ZOOM_MAXIMO: '18',
    })
    expect(p.base.tileSize).toBe(512)
    expect(p.base.zoomOffset).toBe(-1)
    expect(p.base.maxZoom).toBe(18)
  })

  it('incluye tráfico solo si hay URL', () => {
    const p = leerProveedor({
      VITE_MAPA_TRAFICO_URL: 'https://tr.example/{z}/{x}/{y}.png?k={key}',
      VITE_MAPA_CLAVE: 'k1',
      VITE_MAPA_TRAFICO_ATRIBUCION: 'Tráfico X',
    })
    expect(p.trafico?.url).toBe('https://tr.example/{z}/{x}/{y}.png?k=k1')
    expect(p.trafico?.attribution).toBe('Tráfico X')
  })
})
