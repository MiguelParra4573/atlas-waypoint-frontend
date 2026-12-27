import { describe, expect, it } from 'vitest'
import { filtrar, indexar, palabrasDe, resaltar } from './buscarEnLista'

const lista = (...etiquetas: string[]) => indexar(etiquetas.map((etiqueta) => ({ etiqueta })))
const buscar = (indice: ReturnType<typeof lista>, consulta: string) =>
  filtrar(indice, consulta).map((o) => o.etiqueta)
const marcado = (texto: string, consulta: string) =>
  resaltar(texto, palabrasDe(consulta))
    .map((t) => (t.marcado ? `[${t.texto}]` : t.texto))
    .join('')

describe('filtrar', () => {
  it('sin nada escrito devuelve todo en su orden', () => {
    expect(buscar(lista('b', 'a'), '  ')).toEqual(['b', 'a'])
  })

  it.each(['pba0003', 'PBA-0003', 'pba 0003', '0003 pba', 'a-00'])(
    'ignora guiones, espacios y mayúsculas: «%s»',
    (consulta) => {
      expect(buscar(lista('PBA-0003', 'PBB-0004'), consulta)).toEqual(['PBA-0003'])
    },
  )

  it('ignora las tildes en los dos sentidos', () => {
    expect(buscar(lista('Cumbayá', 'Tumbaco'), 'cumbaya')).toEqual(['Cumbayá'])
    expect(buscar(lista('Calderon'), 'calderón')).toEqual(['Calderon'])
  })

  it('exige todas las palabras, en cualquier orden, también en el detalle', () => {
    const indice = indexar([
      { etiqueta: 'Centro Norte', detalle: 'Av. Amazonas' },
      { etiqueta: 'Centro Sur', detalle: 'Av. Maldonado' },
    ])

    expect(filtrar(indice, 'amazonas centro').map((o) => o.etiqueta)).toEqual(['Centro Norte'])
    expect(filtrar(indice, 'amazonas sur')).toEqual([])
  })

  it('no junta el final de la etiqueta con el principio del detalle', () => {
    expect(filtrar(indexar([{ etiqueta: 'ab', detalle: 'cd' }]), 'bc')).toEqual([])
  })

  it('pone primero lo que empieza así, luego las palabras que empiezan y al final el resto', () => {
    const indice = lista('Esquina del parque', 'Parque La Carolina', 'Quito Norte', 'Sur de Quito')

    expect(buscar(indice, 'qui')).toEqual(['Quito Norte', 'Sur de Quito', 'Esquina del parque'])
  })
})

describe('resaltar', () => {
  it('marca con el guion y las tildes del original', () => {
    expect(marcado('PBA-0003', 'pba0003')).toBe('[PBA-0003]')
    expect(marcado('Cumbayá Alto', 'baya')).toBe('Cum[bayá] Alto')
    expect(marcado('Cumbayá'.normalize('NFD'), 'baya')).toBe('Cum[bayá]'.normalize('NFD'))
  })

  it('marca cada palabra y prefiere el comienzo de palabra', () => {
    expect(marcado('Esquina de Quito Norte', 'nor qui')).toBe('Esquina de [Qui]to [Nor]te')
  })

  it('sin coincidencias no marca nada', () => {
    expect(marcado('Quito', 'xyz')).toBe('Quito')
  })
})
