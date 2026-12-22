import { describe, expect, it } from 'vitest'
import {
  ESTADO_INICIAL_EDITOR,
  reducirEditor,
  validarPoligono,
  type AccionEditor,
  type EstadoEditor,
  type Vertice,
} from './editorPoligono'

const A: Vertice = { lat: -0.1, lon: -78.1 }
const B: Vertice = { lat: -0.2, lon: -78.2 }
const C: Vertice = { lat: -0.3, lon: -78.1 }
const D: Vertice = { lat: -0.25, lon: -78.0 }

function aplicar(...acciones: AccionEditor[]): EstadoEditor {
  return acciones.reduce(reducirEditor, ESTADO_INICIAL_EDITOR)
}

const dibujar = (...vs: Vertice[]): AccionEditor[] =>
  vs.map((vertice) => ({ tipo: 'agregar', vertice }))

describe('reducirEditor', () => {
  it('agregar suma vértices en el orden de los clics', () => {
    const estado = aplicar(...dibujar(A, B, C))

    expect(estado.vertices).toEqual([A, B, C])
    expect(estado.cerrado).toBe(false)
  })

  it('cerrar necesita al menos tres vértices', () => {
    expect(aplicar(...dibujar(A, B), { tipo: 'cerrar' }).cerrado).toBe(false)
    expect(aplicar(...dibujar(A, B, C), { tipo: 'cerrar' }).cerrado).toBe(true)
  })

  it('con el polígono cerrado ya no se agregan vértices', () => {
    const estado = aplicar(...dibujar(A, B, C), { tipo: 'cerrar' }, ...dibujar(D))

    expect(estado.vertices).toEqual([A, B, C])
  })

  it('mover reemplaza solo el vértice indicado', () => {
    const estado = aplicar(...dibujar(A, B, C), { tipo: 'mover', indice: 1, vertice: D })

    expect(estado.vertices).toEqual([A, D, C])
  })

  it('mover o eliminar un índice inexistente no cambia nada', () => {
    const base = aplicar(...dibujar(A, B, C))

    expect(reducirEditor(base, { tipo: 'mover', indice: 7, vertice: D })).toBe(base)
    expect(reducirEditor(base, { tipo: 'eliminar', indice: 7 })).toBe(base)
    expect(reducirEditor(ESTADO_INICIAL_EDITOR, { tipo: 'deshacer' })).toBe(ESTADO_INICIAL_EDITOR)
  })

  it('eliminar quita el vértice y conserva el cierre mientras queden tres', () => {
    const estado = aplicar(
      ...dibujar(A, B, C, D),
      { tipo: 'cerrar' },
      { tipo: 'eliminar', indice: 0 },
    )

    expect(estado.vertices).toEqual([B, C, D])
    expect(estado.cerrado).toBe(true)
  })

  it('si quedan menos de tres vértices el polígono se reabre', () => {
    const estado = aplicar(...dibujar(A, B, C), { tipo: 'cerrar' }, { tipo: 'eliminar', indice: 1 })

    expect(estado.vertices).toEqual([A, C])
    expect(estado.cerrado).toBe(false)
  })

  it('deshacer quita el último vértice', () => {
    const estado = aplicar(...dibujar(A, B, C), { tipo: 'deshacer' })

    expect(estado.vertices).toEqual([A, B])
  })

  it('cargar copia los vértices de una geocerca y la deja cerrada', () => {
    const estado = aplicar({ tipo: 'cargar', vertices: [A, B, C] })

    expect(estado).toEqual({ vertices: [A, B, C], cerrado: true })
  })

  it('cargar descarta el último vértice si repite el primero, como el backend', () => {
    const estado = aplicar({ tipo: 'cargar', vertices: [A, B, C, A] })

    expect(estado.vertices).toEqual([A, B, C])
  })

  it('vaciar vuelve al estado inicial', () => {
    expect(aplicar(...dibujar(A, B, C), { tipo: 'vaciar' })).toEqual(ESTADO_INICIAL_EDITOR)
  })
})

describe('validarPoligono', () => {
  it('pide al menos tres vértices', () => {
    expect(validarPoligono(aplicar(...dibujar(A, B)))).toMatch('al menos 3 vértices (hay 2)')
  })

  it('pide cerrar el polígono', () => {
    expect(validarPoligono(aplicar(...dibujar(A, B, C)))).toMatch('Cierra el polígono')
  })

  it('un polígono cerrado con tres vértices es válido', () => {
    expect(validarPoligono(aplicar(...dibujar(A, B, C), { tipo: 'cerrar' }))).toBeNull()
  })
})
