import { useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { useFilasPorPagina } from '../../shared/ui/filasPorPagina'

export const TIPOS = [
  'SPEEDING',
  'LONG_STOP',
  'NO_SIGNAL',
  'DELIVERY_DELAYED',
  'GEOFENCE_EXIT',
  'ZONE_ENTRY',
  'OFF_HOURS',
  'PICO_Y_PLACA',
] as const
export const GRAVEDADES = ['HIGH', 'MEDIUM', 'LOW'] as const
export const ESTADOS = ['ACTIVE', 'ACKNOWLEDGED'] as const

/** Nombres en la dirección: `?tipo=SPEEDING&gravedad=HIGH&estado=ACTIVE&placa=PBA&pagina=2`. */
type Parametro = 'tipo' | 'gravedad' | 'estado' | 'placa' | 'pagina'
export type Cambios = Partial<Record<Exclude<Parametro, 'pagina'>, string | null>>

/** Un valor escrito a mano que no existe se ignora. */
function conocido(valor: string | null, admitidos: readonly string[]): string | null {
  return valor && admitidos.includes(valor) ? valor : null
}

/** En la dirección las páginas empiezan en 1; dentro, en 0. */
function leerPagina(valor: string | null): number {
  const n = Number(valor)
  return Number.isSafeInteger(n) && n > 1 ? n - 1 : 0
}

/** Filtros, búsqueda y página de la bandeja, guardados en la dirección. */
export function useVistaBandeja() {
  const [params, setParams] = useSearchParams()
  const tamano = useFilasPorPagina()
  const pagina = leerPagina(params.get('pagina'))

  const escribir = useCallback(
    (cambios: Partial<Record<Parametro, string | null>>, reemplazar: boolean) => {
      setParams(
        (actuales) => {
          const nuevos = new URLSearchParams(actuales)
          for (const [nombre, valor] of Object.entries(cambios)) {
            if (valor) nuevos.set(nombre, valor)
            else nuevos.delete(nombre)
          }
          return nuevos
        },
        { replace: reemplazar },
      )
    },
    [setParams],
  )

  const irA = useCallback(
    (destino: number, reemplazar = false) =>
      escribir({ pagina: destino > 0 ? String(destino + 1) : null }, reemplazar),
    [escribir],
  )

  /** Todo cambio de filtro o búsqueda vuelve a la página 1. */
  const filtrar = useCallback(
    (cambios: Cambios, reemplazar = false) => escribir({ ...cambios, pagina: null }, reemplazar),
    [escribir],
  )

  // Al cambiar las filas por página, la primera que se veía sigue en pantalla.
  const tamanoPrevio = useRef(tamano)
  useEffect(() => {
    if (tamanoPrevio.current === tamano) return
    const destino = Math.floor((pagina * tamanoPrevio.current) / tamano)
    tamanoPrevio.current = tamano
    if (destino !== pagina) irA(destino, true)
  }, [tamano, pagina, irA])

  return {
    tipo: conocido(params.get('tipo'), TIPOS),
    gravedad: conocido(params.get('gravedad'), GRAVEDADES),
    estado: conocido(params.get('estado'), ESTADOS),
    placa: params.get('placa')?.trim() ?? '',
    pagina,
    tamano,
    irA,
    filtrar,
  }
}
