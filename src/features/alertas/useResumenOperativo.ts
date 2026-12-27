import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useFlotaStore } from '../flota/flotaStore'
import type { Alert } from './alertasApi'
import { resumirOperativas } from './operativas'

/**
 * El resumen del panel depende solo de quién es cada vehículo y de su estado: una posición nueva no
 * lo recalcula.
 */
export function useResumenOperativo(alertas: readonly Alert[] | undefined) {
  const identidades = useFlotaStore(
    useShallow((s) => Object.values(s.vehiculos).map((v) => `${v.id}\t${v.status}\t${v.plate}`)),
  )
  return useMemo(() => {
    if (!alertas) return null
    const porId = Object.fromEntries(
      identidades.map((identidad) => {
        const [id = '', status = '', plate = ''] = identidad.split('\t')
        return [id, { status, plate }]
      }),
    )
    return resumirOperativas(alertas, porId)
  }, [alertas, identidades])
}
