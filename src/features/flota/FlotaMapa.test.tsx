import { render } from '@testing-library/react'
import L from 'leaflet'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FlotaMapa } from './FlotaMapa'

describe('FlotaMapa', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('vuelve a medir el mapa cuando cambia su hueco y deja de mirar al salir', () => {
    let alCambiar = () => {}
    const desconectar = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          alCambiar = callback
        }
        observe() {}
        disconnect = desconectar
      },
    )
    const medir = vi.spyOn(L.Map.prototype, 'invalidateSize')
    const { unmount } = render(<FlotaMapa vehiculos={[]} ahora={0} onSeleccionar={() => {}} />)
    medir.mockClear()

    alCambiar()

    expect(medir).toHaveBeenCalledTimes(1)
    unmount()
    expect(desconectar).toHaveBeenCalled()
  })
})
