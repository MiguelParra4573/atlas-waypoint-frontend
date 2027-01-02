import { describe, expect, it } from 'vitest'
import { jornadaDePrueba } from '../detalle/testing'
import { fraseDeCarga, paradasEnCarga } from './carga'
import { porTurnos } from './turnos'

describe('orden de carga', () => {
  it('sigue el de la jornada: lo último que se entrega entra primero', () => {
    const j = jornadaDePrueba({ loadOrder: ['s2', 's3', 's1', 'ya-no-esta'] })
    expect(paradasEnCarga(j).map((p) => p.letter)).toEqual(['B', 'C', 'A'])
  })

  it.each([
    [[], ''],
    [['A'], 'Carga la A.'],
    [['B', 'A'], 'Carga primero la B y al final la A.'],
    [['D', 'C', 'B', 'A'], 'Carga primero la D, después la C, la B y al final la A.'],
    [['F', 'E', 'D', 'C', 'B', 'A'], 'Carga primero la F, después la E, la D… y al final la A.'],
  ])('se dice en una frase: %j', (letras, frase) => {
    expect(fraseDeCarga(letras)).toBe(frase)
  })
})

it('por turnos, nunca corren más tareas que las permitidas y todas terminan', async () => {
  const enTurno = porTurnos(2)
  let activas = 0
  let maximas = 0
  const tarea = (n: number) =>
    enTurno(async () => {
      maximas = Math.max(maximas, ++activas)
      await Promise.resolve()
      activas--
      if (n === 1) throw new Error('falla')
      return n
    })

  const resultados = await Promise.allSettled([0, 1, 2, 3, 4].map(tarea))

  expect(maximas).toBe(2)
  expect(resultados.map((r) => r.status)).toEqual([
    'fulfilled',
    'rejected',
    'fulfilled',
    'fulfilled',
    'fulfilled',
  ])
})
