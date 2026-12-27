import { describe, expect, it } from 'vitest'
import {
  GRUPOS_CONFIGURACION,
  SECCIONES_CONFIGURACION,
} from '../../features/configuracion/secciones'
import { CATALOGOS, codigosDe, entradaDe, type NombreCatalogo } from './catalogo'
import { CLASE_ICONO } from './iconos'

const CSS = Object.values(
  import.meta.glob<string>(['/src/shared/ui/*.css', '/src/features/configuracion/*.css'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('\n')

const CLASES = new Set<string>([
  ...Object.values(CLASE_ICONO),
  ...GRUPOS_CONFIGURACION.map((g) => g.icono),
  ...SECCIONES_CONFIGURACION.map((s) => s.icono),
  ...(Object.keys(CATALOGOS) as NombreCatalogo[]).flatMap((c) =>
    codigosDe(c).map((codigo) => entradaDe(c, codigo).icono),
  ),
  // El de un código que el catálogo no conoce.
  entradaDe('vehiculo', 'OTRO').icono,
])

describe('iconos', () => {
  // Sin su dibujo, el icono sale como un cuadrado relleno.
  it.each([...CLASES])('%s tiene su dibujo', (clase) => {
    expect(CSS).toContain(`.${clase} {`)
  })
})
