import { describe, expect, it } from 'vitest'
import {
  gruposPermitidos,
  PERMISOS_CONFIGURACION,
  SECCIONES_CONFIGURACION,
  rutasConfiguracion,
} from './secciones'

describe('secciones de configuración', () => {
  it('las rutas no se repiten y hay una ruta por sección', () => {
    const rutas = SECCIONES_CONFIGURACION.map((s) => s.ruta)

    expect(new Set(rutas).size).toBe(rutas.length)
    expect(rutasConfiguracion).toHaveLength(rutas.length)
  })

  it('los permisos de configuración son los cinco de gestión, sin repetir', () => {
    expect(PERMISOS_CONFIGURACION.toSorted()).toEqual([
      'GESTIONAR_ALERTAS',
      'GESTIONAR_ENTREGAS',
      'GESTIONAR_FLOTA',
      'GESTIONAR_GEOCERCAS',
      'GESTIONAR_USUARIOS',
    ])
  })

  it('gruposPermitidos descarta secciones y grupos vacíos', () => {
    const grupos = gruposPermitidos(['GESTIONAR_ENTREGAS', 'VER_OPERACION'])

    expect(grupos.map((g) => g.etiqueta)).toEqual(['Zonas', 'Operación'])
    expect(gruposPermitidos([])).toEqual([])
  })
})
