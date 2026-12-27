import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALMA_MS, Cifra } from './Cifra'
import { DataTable } from './DataTable'
import { DUR_MEDIA_MS, DUR_PANEL_MS } from './movimiento'
import { MAX_FILAS_ANIMADAS } from './useFilasNuevas'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const tabla = (filas: string[], cargando = false) => (
  <DataTable
    etiqueta="Placas"
    columnas={[{ id: 'placa', encabezado: 'Placa', celda: (f: string) => f }]}
    filas={filas}
    clave={(f) => f}
    cargando={cargando}
  />
)
const nuevas = () => [...document.querySelectorAll('.fila-nueva')].map((f) => f.textContent)

describe('filas que aparecen', () => {
  it('la carga inicial no marca nada; luego, solo las que no estaban', () => {
    const { rerender } = render(tabla([], true))
    rerender(tabla(['A', 'B']))
    expect(nuevas()).toEqual([])

    rerender(tabla(['A']))
    rerender(tabla(['A', 'B', 'C']))
    expect(nuevas()).toEqual(['B', 'C'])

    act(() => vi.advanceTimersByTime(DUR_MEDIA_MS))
    expect(nuevas()).toEqual([])
    // Un refresco con las mismas filas no vuelve a animar.
    rerender(tabla(['A', 'B', 'C']))
    expect(nuevas()).toEqual([])
  })

  it('con más filas que el tope no anima ninguna', () => {
    const muchas = Array.from({ length: MAX_FILAS_ANIMADAS + 1 }, (_, i) => `P${i}`)
    const { rerender } = render(tabla(['A']))
    rerender(tabla(muchas))
    expect(nuevas()).toEqual([])
  })
})

describe('cifra de indicador', () => {
  const cifra = () => screen.getByText(/^\d+$|^—$/)
  const cambiada = () => cifra().classList.contains('cifra--cambio')

  it('destella al cambiar tras un rato quieta, no en la primera carga ni sin parar', () => {
    const { rerender } = render(<Cifra valor="—" />)
    act(() => vi.advanceTimersByTime(CALMA_MS))
    rerender(<Cifra valor="4" />)
    expect(cambiada()).toBe(false)

    act(() => vi.advanceTimersByTime(CALMA_MS))
    rerender(<Cifra valor="5" />)
    expect(cambiada()).toBe(true)
    act(() => vi.advanceTimersByTime(DUR_PANEL_MS))
    expect(cambiada()).toBe(false)

    rerender(<Cifra valor="6" />)
    expect(cambiada()).toBe(false)
  })

  it('no destella si se le pide', () => {
    const { rerender } = render(<Cifra valor="4" realzar={false} />)
    act(() => vi.advanceTimersByTime(CALMA_MS))
    rerender(<Cifra valor="5" realzar={false} />)
    expect(cambiada()).toBe(false)
  })
})
