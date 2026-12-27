import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api/http'
import type { Opcion } from '../../../shared/ui/Combobox'
import type { VehicleDetail } from '../../vehiculo/vehiculoApi'
import { useTienePermiso } from '../../auth/sessionStore'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { detalleVehiculo } from '../vehiculos/detalleVehiculo'
import { useVehiculos } from '../vehiculos/vehiculosQueries'
import { CLAVE_VEHICULOS_ELEGIBLES, listarVehiculosElegibles, type Entrega } from './entregasApi'

interface Candidato {
  id: string
  plate: string
  status: string
  type?: string | undefined
  capacityKg?: number | null | undefined
}

/** Por qué el backend rechazaría la asignación (`DeliveryService.asignar`), si la rechazaría. */
function motivo(v: Candidato, cargaKg: number | null): string | null {
  if (v.status !== 'IDLE' && v.status !== 'ACTIVE') return 'No recibe entregas'
  if (cargaKg != null && v.capacityKg != null && cargaKg > v.capacityKg) {
    return `No admite ${cargaKg.toLocaleString('es')} kg`
  }
  return null
}

/**
 * Los vehículos entre los que se elige al asignar `entrega`. Con permiso de flota salen del
 * listado de vehículos, que los trae todos; sin él, el backend solo deja leer la instantánea de la
 * flota, que omite a los que nunca han reportado posición.
 */
export function useVehiculosParaEntrega(entrega: Entrega | null) {
  const conListado = useTienePermiso('GESTIONAR_FLOTA')
  const listado = useVehiculos(conListado)
  const instantanea = useQuery({
    queryKey: CLAVE_VEHICULOS_ELEGIBLES,
    queryFn: listarVehiculosElegibles,
  })
  const { nombreDe } = useTiposDeVehiculo()
  const consulta = conListado ? listado : instantanea

  const candidatos: Candidato[] = conListado
    ? (listado.data ?? []).filter((v) => v.status !== 'DECOMMISSIONED')
    : (instantanea.data ?? []).flatMap((v) =>
        v.status === null || v.status === 'DECOMMISSIONED'
          ? []
          : [{ id: v.vehicleId, plate: v.plate ?? 'Vehículo sin placa', status: v.status }],
      )

  const placaConocida = (id: string) =>
    listado.data?.find((v) => v.id === id)?.plate ??
    instantanea.data?.find((v) => v.vehicleId === id)?.plate ??
    null

  // El que ya tiene la entrega puede no estar en la lista (de baja, o sin posición): se consulta
  // su ficha para enseñar la placa en lugar de un campo vacío.
  const actual = entrega?.vehicleId ?? null
  const fuera = actual !== null && consulta.isSuccess && !candidatos.some((v) => v.id === actual)
  const ficha = useQuery({
    queryKey: ['vehiculo', actual, 'detalle'],
    queryFn: () => apiFetch<VehicleDetail>(`/vehicles/${actual}/detail`),
    enabled: fuera,
  })

  const opciones: Opcion[] = candidatos.map((v) => {
    const razon = motivo(v, entrega?.cargoKg ?? null)
    const detalle = detalleVehiculo({
      tipo: v.type === undefined ? undefined : nombreDe(v.type),
      estado: v.status,
      capacidadKg: v.capacityKg,
    })
    return {
      valor: v.id,
      etiqueta: v.plate,
      detalle: razon ? `${detalle} · ${razon}` : detalle,
      deshabilitada: razon !== null,
    }
  })
  // Los que se pueden elegir, primero.
  opciones.sort((a, b) => Number(a.deshabilitada) - Number(b.deshabilitada))
  if (fuera) {
    const estado = ficha.data?.status
    opciones.unshift({
      valor: actual,
      etiqueta: ficha.data?.plate ?? placaConocida(actual) ?? 'Vehículo asignado',
      detalle: estado ? `Asignado ahora · ${detalleVehiculo({ estado })}` : 'Asignado ahora',
      deshabilitada: true,
    })
  }

  return {
    opciones,
    conListado,
    placa: placaConocida,
    cargando: consulta.isPending,
    error: consulta.isError ? 'No se pudieron cargar los vehículos.' : null,
    reintentar: () => void consulta.refetch(),
  }
}
