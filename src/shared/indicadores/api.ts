import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api/http'
import { CODIGOS_INDICADOR, type CodigoIndicador } from './catalogo'

/** Un elemento de `/kpi-settings`. La lista llega y se guarda en el orden en que se ve. */
export interface AjusteIndicador {
  code: CodigoIndicador
  visible: boolean
  /** En la unidad del backend; `null` es "sin meta". */
  target: number | null
}

interface Respuesta {
  indicators: (Omit<AjusteIndicador, 'target'> & { target?: number | null })[]
}

export const CLAVE_INDICADORES = ['kpi-settings']

/** Un código que esta versión todavía no conoce no se puede pintar: se deja fuera. */
const leer = (r: Respuesta): AjusteIndicador[] =>
  r.indicators
    .filter((i) => CODIGOS_INDICADOR.includes(i.code))
    .map(({ code, visible, target }) => ({ code, visible, target: target ?? null }))

export const leerIndicadores = () => apiFetch<Respuesta>('/kpi-settings').then(leer)

export const guardarIndicadores = (indicators: AjusteIndicador[]) =>
  apiFetch<Respuesta>('/kpi-settings', { method: 'PUT', json: { indicators } }).then(leer)

export function useIndicadores(activo = true) {
  return useQuery<AjusteIndicador[], Error>({
    queryKey: CLAVE_INDICADORES,
    queryFn: leerIndicadores,
    enabled: activo,
  })
}
