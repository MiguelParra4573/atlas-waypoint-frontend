import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api/http'
import type { Opcion } from '../../../shared/ui/Combobox'
import type { VehicleDetail } from '../../vehiculo/vehiculoApi'
import { detalleVehiculo } from '../vehiculos/detalleVehiculo'
import {
  CLAVE_ENTREGAS,
  listarVehiculosAsignables,
  type Entrega,
  type VehiculoAsignable,
} from './entregasApi'

/** Por qué el backend rechazaría la asignación (`DeliveryService.asignar`), si la rechazaría. */
function motivo(v: VehiculoAsignable, cargaKg: number | null): string | null {
  if (!v.acceptsDeliveries) return 'No recibe entregas'
  if (cargaKg != null && v.capacityKg != null && cargaKg > v.capacityKg) {
    return `No admite ${cargaKg.toLocaleString('es')} kg`
  }
  return null
}

const detalleDe = (v: VehiculoAsignable) =>
  detalleVehiculo({ tipo: v.typeName, estado: v.status, capacidadKg: v.capacityKg })

/** Los vehículos de la asignación: para elegir al asignar `entrega`, filtrar y nombrarlos. */
export function useVehiculosParaEntrega(entrega: Entrega | null) {
  const consulta = useQuery({
    queryKey: [...CLAVE_ENTREGAS, 'vehiculos'],
    queryFn: listarVehiculosAsignables,
  })
  const vehiculos = consulta.data ?? []
  const placaConocida = (id: string) => vehiculos.find((v) => v.id === id)?.plate ?? null

  // El que ya tiene la entrega puede no estar en la lista (de baja): se consulta su ficha para
  // enseñar la placa en lugar de un campo vacío.
  const actual = entrega?.vehicleId ?? null
  const fuera = actual !== null && consulta.isSuccess && !vehiculos.some((v) => v.id === actual)
  const ficha = useQuery({
    queryKey: ['vehiculo', actual, 'detalle'],
    queryFn: () => apiFetch<VehicleDetail>(`/vehicles/${actual}/detail`),
    enabled: fuera,
  })

  const opciones: Opcion[] = vehiculos.map((v) => {
    const razon = motivo(v, entrega?.cargoKg ?? null)
    return {
      valor: v.id,
      etiqueta: v.plate,
      detalle: razon ? `${detalleDe(v)} · ${razon}` : detalleDe(v),
      deshabilitada: razon !== null,
    }
  })
  // Los que se pueden elegir, primero.
  opciones.sort((a, b) => Number(a.deshabilitada) - Number(b.deshabilitada))
  if (fuera) {
    const estado = ficha.data?.status
    opciones.unshift({
      valor: actual,
      etiqueta: ficha.data?.plate ?? 'Vehículo asignado',
      detalle: estado ? `Asignado ahora · ${detalleVehiculo({ estado })}` : 'Asignado ahora',
      deshabilitada: true,
    })
  }

  return {
    opciones,
    /** Todos, para filtrar el listado: ninguno deshabilitado. */
    todos: vehiculos.map((v) => ({ valor: v.id, etiqueta: v.plate, detalle: detalleDe(v) })),
    placa: placaConocida,
    cargando: consulta.isPending,
    error: consulta.isError ? 'No se pudieron cargar los vehículos.' : null,
    reintentar: () => void consulta.refetch(),
  }
}
