import { useState } from 'react'
import type { Alert, VehiculoEnBandeja } from './alertasApi'

type Filas = readonly VehiculoEnBandeja[]

/** Las mismas filas y alertas, en el mismo orden, con cada alerta actualizada. */
function ponerAlDia(filas: Filas, actualizar: (alerta: Alert) => Alert): Filas {
  return filas.map((v) => {
    const alerts = v.alerts.map(actualizar)
    const atendidas = v.alerts.filter(
      (a, i) => a.status === 'ACTIVE' && alerts[i]?.status !== 'ACTIVE',
    ).length
    const unacknowledgedCount = Math.max(0, v.unacknowledgedCount - atendidas)
    return { ...v, alerts, unacknowledgedCount }
  })
}

/** Qué vehículos y alertas hay y en qué orden van: si cambia, hay algo que aplicar. */
const firma = (filas: Filas) =>
  JSON.stringify(filas.map((v) => [v.vehicleId, v.alerts.map((a) => a.id).sort()]))

/**
 * Las filas de la bandeja. Mientras se usa la lista (`retener`) no cambian de orden ni de número, y
 * solo se actualiza el estado de las alertas que ya estaban.
 *
 * @param items lo último que respondió el servidor.
 * @param clave filtros y página a los que responde; `null` si todavía es la respuesta anterior.
 */
export function useBandejaQuieta(
  items: Filas | undefined,
  { clave, retener }: { clave: string | null; retener: boolean },
) {
  const [estado, setEstado] = useState<{
    clave: string | null
    entrada: Filas | undefined
    filas: Filas
  }>({ clave: null, entrada: undefined, filas: [] })

  const retiene = retener && clave !== null && estado.clave === clave && estado.filas.length > 0
  let actual = estado
  if (
    items &&
    (estado.entrada !== items || estado.clave !== clave || (!retiene && estado.filas !== items))
  ) {
    let filas = items
    if (retiene) {
      const frescas = new Map(items.flatMap((v) => v.alerts.map((a) => [a.id, a])))
      filas = ponerAlDia(estado.filas, (a) => frescas.get(a.id) ?? a)
    }
    actual = { clave, entrada: items, filas }
    setEstado(actual)
  }

  return {
    filas: actual.filas,
    hayCambios:
      retiene && actual.entrada !== undefined && firma(actual.filas) !== firma(actual.entrada),
    /** Pone la lista al día aunque se esté usando. */
    aplicar: () => setEstado((e) => ({ ...e, filas: e.entrada ?? e.filas })),
    /** Lo que se acaba de reconocer se ve al momento, aunque el filtro ya no lo traiga. */
    marcarReconocidas: (ids: readonly string[]) => {
      const hechas = new Set(ids)
      setEstado((e) => ({
        ...e,
        filas: ponerAlDia(e.filas, (a) =>
          a.status === 'ACTIVE' && hechas.has(a.id) ? { ...a, status: 'ACKNOWLEDGED' } : a,
        ),
      }))
    },
  }
}
