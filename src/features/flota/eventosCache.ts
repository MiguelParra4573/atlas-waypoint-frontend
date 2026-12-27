import type { QueryClient } from '@tanstack/react-query'
import type { Alert, AlertPage } from '../alertas/alertasApi'
import type { Entrega } from '../configuracion/entregas/entregasApi'
import { CLAVE_ENTREGAS } from '../configuracion/entregas/entregasApi'
import type { VehicleAlert, VehicleDetail } from '../vehiculo/vehiculoApi'

/** Versión del contrato de los eventos `alert` y `delivery` que este cliente entiende. */
export const SCHEMA_VERSION = 1

/** `data` del evento SSE `alert`: la alerta más el vehículo y la placa. */
export interface EventoAlerta extends Alert {
  schemaVersion: number
  plate: string | null
}

/** `data` del evento SSE `delivery`: la misma forma que `/deliveries` más la versión. */
export interface EventoEntrega extends Entrega {
  schemaVersion: number
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

/** Versión conocida: si no, avisa por consola y el evento se ignora. */
function versionConocida(evento: string, datos: Record<string, unknown>): boolean {
  if (datos['schemaVersion'] === SCHEMA_VERSION) return true
  console.warn(`Evento ${evento} con schemaVersion desconocido:`, datos['schemaVersion'])
  return false
}

export function aVehicleAlert(a: Alert): VehicleAlert {
  return {
    measuredValue: a.measuredValue ?? null,
    thresholdValue: a.thresholdValue ?? null,
    zoneName: a.zoneName ?? null,
    lat: a.lat ?? null,
    lon: a.lon ?? null,
    id: a.id,
    type: a.type,
    severity: a.severity,
    status: a.status,
    triggeredAt: a.triggeredAt ?? '',
    resolvedAt: a.resolvedAt,
    ruleId: a.ruleId ?? null,
    ruleName: a.ruleName ?? null,
  }
}

function aAlert(e: EventoAlerta): Alert {
  const { schemaVersion: _version, plate: _placa, ...alerta } = e
  return alerta
}

/**
 * Aplica un evento `alert` a las cachés: páginas de `/alertas`, alertas del vehículo. Una alerta
 * RESOLVED sale de las abiertas; una nueva solo entra a la primera página; el id deduplica.
 */
export function aplicarAlerta(cliente: QueryClient, evento: EventoAlerta): void {
  const alerta = aAlert(evento)
  const resuelta = alerta.status === 'RESOLVED'

  for (const [clave, datos] of cliente.getQueriesData<AlertPage>({ queryKey: ['alertas'] })) {
    if (!datos) continue
    const existe = datos.items.some((a) => a.id === alerta.id)
    let items = datos.items
    let total = datos.total
    if (existe) {
      items = resuelta
        ? datos.items.filter((a) => a.id !== alerta.id)
        : datos.items.map((a) => (a.id === alerta.id ? alerta : a))
      if (resuelta) total = Math.max(0, total - 1)
    } else if (!resuelta && clave[1] === 0) {
      items = [alerta, ...datos.items].slice(0, datos.size)
      total += 1
    } else {
      continue
    }
    cliente.setQueryData<AlertPage>(clave, { ...datos, items, total })
  }

  cliente.setQueryData<VehicleAlert[]>(['vehiculo', alerta.vehicleId, 'alertas'], (actual) => {
    if (!actual) return actual
    const nueva = aVehicleAlert(alerta)
    return actual.some((a) => a.id === alerta.id)
      ? actual.map((a) => (a.id === alerta.id ? nueva : a))
      : [nueva, ...actual]
  })
}

/**
 * Aplica un evento `delivery`: la lista de pendientes (sin vehículo, estado PENDING) y el detalle
 * del vehículo si está en caché.
 */
export function aplicarEntrega(cliente: QueryClient, evento: EventoEntrega): void {
  const { schemaVersion: _version, ...entrega } = evento
  const pendiente = entrega.status === 'PENDING' && entrega.vehicleId === null

  cliente.setQueryData<Entrega[]>(CLAVE_ENTREGAS, (actual) => {
    if (!actual) return actual
    const sin = actual.filter((e) => e.id !== entrega.id)
    if (!pendiente) return sin
    return actual.some((e) => e.id === entrega.id)
      ? actual.map((e) => (e.id === entrega.id ? entrega : e))
      : [...sin, entrega]
  })

  if (entrega.vehicleId) {
    cliente.setQueryData<VehicleDetail>(['vehiculo', entrega.vehicleId, 'detalle'], (actual) =>
      actual ? { ...actual, deliveryId: entrega.id, deliveryStatus: entrega.status } : actual,
    )
  }
}

/** Despacha un evento SSE con nombre `alert` o `delivery`; devuelve si lo reconoció. */
export function aplicarEventoNombrado(
  cliente: QueryClient,
  nombre: string,
  datos: unknown,
): boolean {
  if (nombre !== 'alert' && nombre !== 'delivery') return false
  // El backend envuelve la carga en {schemaVersion, tipo, vehicleId, datos}, como en `position`.
  if (esObjeto(datos) && esObjeto(datos['datos'])) datos = datos['datos']
  if (!esObjeto(datos) || !versionConocida(nombre, datos)) return true
  if (typeof datos['id'] !== 'string') return true
  if (nombre === 'alert') aplicarAlerta(cliente, datos as unknown as EventoAlerta)
  else aplicarEntrega(cliente, datos as unknown as EventoEntrega)
  return true
}
