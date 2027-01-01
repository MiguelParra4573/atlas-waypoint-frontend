import { describe, expect, it } from 'vitest'
import {
  GRUPOS_CONFIGURACION,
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

  it('los permisos de configuración son los seis de gestión, sin repetir', () => {
    expect(PERMISOS_CONFIGURACION.toSorted()).toEqual([
      'GESTIONAR_ALERTAS',
      'GESTIONAR_ENTREGAS',
      'GESTIONAR_FLOTA',
      'GESTIONAR_GEOCERCAS',
      'GESTIONAR_INDICADORES',
      'GESTIONAR_USUARIOS',
    ])
  })

  it('cada grupo tiene su color y ningún icono se repite', () => {
    const iconos = [
      ...GRUPOS_CONFIGURACION.map((g) => g.icono),
      ...SECCIONES_CONFIGURACION.map((s) => s.icono),
    ]

    expect(new Set(GRUPOS_CONFIGURACION.map((g) => g.tono)).size).toBe(GRUPOS_CONFIGURACION.length)
    expect(new Set(iconos).size).toBe(iconos.length)
  })

  it('gruposPermitidos conserva el icono y el color del grupo', () => {
    expect(gruposPermitidos(['GESTIONAR_FLOTA'])).toMatchObject([
      { etiqueta: 'Flota', icono: 'i-truck', tono: 'flota' },
    ])
  })

  it('gruposPermitidos descarta secciones y grupos vacíos', () => {
    const grupos = gruposPermitidos(['GESTIONAR_ENTREGAS', 'VER_OPERACION'])

    expect(grupos.map((g) => g.etiqueta)).toEqual(['Zonas', 'Operación'])
    expect(gruposPermitidos([])).toEqual([])
  })
})
