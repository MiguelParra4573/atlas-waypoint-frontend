import { describe, expect, it } from 'vitest'
import { colocarTarjeta, elegirEtiquetas, hayQueRecolocar, puntoDeEnfoque } from './geometria'
import type { Ancla } from './seleccionStore'

const mapas = [
  { ancho: 900, alto: 600 },
  { ancho: 390, alto: 600 },
  { ancho: 540, alto: 420 },
]

describe('colocarTarjeta', () => {
  it.each(mapas)('en $ancho×$alto no sale del mapa ni tapa el círculo', ({ ancho, alto }) => {
    for (let x = 0; x <= ancho; x += 30) {
      for (let y = 0; y <= alto; y += 30) {
        const l = colocarTarjeta({ x, y, ancho, alto })
        expect(l.left).toBeGreaterThanOrEqual(0)
        expect(l.left + l.width).toBeLessThanOrEqual(ancho)
        expect(l.top).toBeGreaterThanOrEqual(0)
        expect(l.bottom).toBeGreaterThanOrEqual(0)
        const tapa = x >= l.left && x <= l.left + l.width && y >= l.top && y <= alto - l.bottom
        expect(tapa, `círculo en ${x},${y}`).toBe(false)
      }
    }
  })

  it('va a la derecha y, si no cabe, a la izquierda', () => {
    const mapa = { y: 300, ancho: 900, alto: 600 }
    expect(colocarTarjeta({ ...mapa, x: 200 }).left).toBe(222)
    expect(colocarTarjeta({ ...mapa, x: 800 }).left).toBe(458)
  })
})

describe('hayQueRecolocar', () => {
  const ancla: Ancla = { id: 'a', x: 200, y: 300, ancho: 900, alto: 600, version: 1 }

  it('aguanta los movimientos pequeños del vehículo', () => {
    expect(hayQueRecolocar(ancla, { ...ancla, x: 190, y: 320 })).toBe(false)
  })

  it.each([
    ['se movió el mapa', { version: 2 }],
    ['es otro vehículo', { id: 'b' }],
    ['cambió el tamaño', { ancho: 800 }],
    ['se alejó mucho', { x: 10, y: 300 }],
    ['quedaría tapado', { x: 215 }],
  ])('recoloca si %s', (_, cambio) => {
    expect(hayQueRecolocar(ancla, { ...ancla, ...cambio })).toBe(true)
  })
})

describe('placas en el mapa', () => {
  it('escribe las que se ven y no se montan', () => {
    const puntos = [
      { id: 'a', x: 100, y: 100 },
      { id: 'encima', x: 130, y: 110 },
      { id: 'lejos', x: 300, y: 100 },
      { id: 'fuera', x: -20, y: 100 },
    ]
    expect([...elegirEtiquetas(puntos, 800, 600)]).toEqual(['a', 'lejos'])
  })

  it('al enfocar deja sitio para la tarjeta, y en el celular arriba', () => {
    expect(puntoDeEnfoque(900, 600, false)).toEqual({ x: 279, y: 300 })
    expect(puntoDeEnfoque(390, 600, false).x).toBe(40)
    expect(puntoDeEnfoque(390, 500, true)).toEqual({ x: 195, y: 110 })
  })
})
