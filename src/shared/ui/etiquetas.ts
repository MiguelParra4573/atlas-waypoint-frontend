/**
 * Etiquetas en español de los valores del backend. Un valor interno desconocido se muestra como
 * texto corriente («ALGO_NUEVO» se ve «Algo nuevo»).
 */

export type Tono = 'ok' | 'in' | 'wa' | 'er' | 'ne'

function mapa(etiquetas: Record<string, string>) {
  return (valor: string | null | undefined): string =>
    valor ? (etiquetas[valor] ?? legible(valor)) : '—'
}

function legible(valor: string): string {
  if (!/^[A-Z]+(_[A-Z]+)*$/.test(valor)) return valor
  const texto = valor.toLowerCase().replaceAll('_', ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export const etiquetaTipoAlerta = mapa({
  SPEEDING: 'Exceso de velocidad',
  GEOFENCE_EXIT: 'Salida de zona',
  LONG_STOP: 'Parada prolongada',
  NO_SIGNAL: 'Sin señal',
  DELIVERY_DELAYED: 'Entrega retrasada',
  PICO_Y_PLACA: 'Pico y placa',
  ZONE_ENTRY: 'Entrada a una zona',
  OFF_HOURS: 'Fuera de horario',
})

export const etiquetaSeveridad = mapa({ HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja' })

export const etiquetaEstadoAlerta = mapa({
  ACTIVE: 'Sin reconocer',
  ACKNOWLEDGED: 'Reconocida',
  RESOLVED: 'Resuelta',
})

export const etiquetaEstadoVehiculo = mapa({
  ACTIVE: 'Activo',
  IDLE: 'Disponible',
  MAINTENANCE: 'Mantenimiento',
  DECOMMISSIONED: 'De baja',
})

export const etiquetaEstadoEntrega = mapa({
  PENDING: 'Pendiente',
  IN_TRANSIT: 'En tránsito',
  DELIVERED: 'Entregada',
  DELAYED: 'Retrasada',
  NOT_DELIVERED: 'No entregada',
})

export const etiquetaMotivoNoEntrega = mapa({
  RECIPIENT_ABSENT: 'Destinatario ausente',
  WRONG_ADDRESS: 'Dirección incorrecta',
  REJECTED: 'Rechazado',
  DAMAGED: 'Dañado',
  NO_TIME: 'Sin tiempo',
  NOT_LOADED: 'No cargado',
})

export const etiquetaEstadoJornada = mapa({
  DRAFT: 'Borrador',
  CONFIRMED: 'Confirmada',
  IN_PROGRESS: 'En ruta',
  CLOSED: 'Cerrada',
  CANCELLED: 'Cancelada',
})

/** El resultado de cada fila al revisar una lista antes de guardarla. */
export const etiquetaFilaDeCarga = mapa({
  ERROR: 'Con errores',
  UNRESOLVED: 'Por ubicar',
  OK: 'Listas',
})

export const etiquetaEstadoUsuario = mapa({ ACTIVE: 'Activo', INACTIVE: 'Inactivo' })

export const etiquetaProposito = mapa({
  DELIVERY: 'Reparto',
  SLOW_ZONE: 'Velocidad reducida',
  RISK: 'Riesgo',
  DEPOT: 'Patio o centro',
  OTHER: 'Otra',
})

export const etiquetaClaseDeLugar = mapa({
  INTERSECTION: 'Cruce',
  STREET: 'Calle',
  ADDRESS: 'Dirección',
  POI: 'Sitio',
  NEIGHBORHOOD: 'Barrio',
})

export const etiquetaClaseFeriado = mapa({ FERIADO: 'Feriado', SUSPENSION: 'Suspensión' })

/** Nivel de severidad para las barras del indicador (1 a 3); 0 si no se conoce. */
export function nivelSeveridad(severidad: string): 0 | 1 | 2 | 3 {
  return severidad === 'HIGH' ? 3 : severidad === 'MEDIUM' ? 2 : severidad === 'LOW' ? 1 : 0
}

export function tonoSeveridad(severidad: string): Tono {
  return severidad === 'HIGH' ? 'er' : severidad === 'MEDIUM' ? 'wa' : 'ne'
}

export function tonoEstadoVehiculo(estado: string): Tono {
  switch (estado) {
    case 'ACTIVE':
      return 'in'
    case 'IDLE':
      return 'ok'
    case 'MAINTENANCE':
      return 'wa'
    default:
      return 'ne'
  }
}

const ACCIONES: Record<string, string> = {
  CREAR: 'Crear',
  CARGA_MASIVA: 'Carga masiva',
  EDITAR: 'Editar',
  BAJA: 'Dar de baja',
  REACTIVAR: 'Reactivar',
  ASIGNAR: 'Asignar',
  DESASIGNAR: 'Desasignar',
  CONFIRMAR: 'Confirmar',
  REGISTRAR_NO_ENTREGA: 'Registrar no entrega',
  REABRIR: 'Reabrir',
  CANCELAR: 'Cancelar',
  REORDENAR_PARADAS: 'Reordenar paradas',
  AGREGAR_PAQUETE: 'Agregar paquete',
  QUITAR_PAQUETE: 'Quitar paquete',
  CAMBIAR_VEHICULO: 'Cambiar vehículo',
  TRAZAR_RUTA: 'Trazar ruta',
  RESOLVER: 'Resolver',
  RECONOCER: 'Reconocer',
  GENERAR_TOKEN: 'Generar token',
  CAMBIAR_ESTADO: 'Cambiar estado',
  CAMBIAR_ROL: 'Cambiar rol',
  CAMBIAR_PERMISOS: 'Cambiar permisos',
  RESTABLECER_CONTRASENA: 'Restablecer contraseña',
  SOLICITAR_RECUPERACION: 'Pedir enlace de recuperación',
  RECUPERAR_CONTRASENA: 'Recuperar contraseña',
  CERRAR_SESION: 'Cerrar sesión',
}
export const etiquetaAccionAuditoria = mapa(ACCIONES)
/** Las acciones que registra la auditoría, en el orden del selector. */
export const ACCIONES_AUDITORIA: readonly string[] = Object.keys(ACCIONES)

/** Entidades auditables, en el orden del selector; la clave es el primer segmento de la ruta. */
export const ENTIDADES_AUDITORIA = [
  'vehicles',
  'drivers',
  'geofences',
  'locations',
  'deliveries',
  'workdays',
  'users',
  'roles',
  'alert-rules',
  'kpi-settings',
  'distribution-centers',
  'delivery-window-templates',
  'work-schedules',
  'gps-devices',
  'vehicle-types',
  'holidays',
  'alerts',
] as const

export const etiquetaEntidadAuditoria = mapa({
  vehicles: 'Vehículos',
  drivers: 'Conductores',
  geofences: 'Geocercas',
  locations: 'Puntos de entrega',
  deliveries: 'Entregas',
  workdays: 'Jornadas',
  users: 'Usuarios',
  roles: 'Roles',
  'alert-rules': 'Reglas de alerta',
  'kpi-settings': 'Indicadores',
  'distribution-centers': 'Centros de distribución',
  'delivery-window-templates': 'Plantillas de ventana',
  'work-schedules': 'Horario de trabajo',
  'gps-devices': 'Dispositivos GPS',
  'vehicle-types': 'Tipos de vehículo',
  holidays: 'Feriados',
  alerts: 'Alertas',
})

/** Los mismos textos que muestra Roles y permisos, que los recibe de la base. */
export const etiquetaPermiso = mapa({
  VER_OPERACION: 'Ver mapa, flota y alertas',
  GESTIONAR_ENTREGAS: 'Crear y asignar entregas',
  RECONOCER_ALERTAS: 'Reconocer alertas',
  GESTIONAR_FLOTA: 'Gestionar vehículos y conductores',
  GESTIONAR_USUARIOS: 'Gestionar usuarios',
  GESTIONAR_GEOCERCAS: 'Gestionar geocercas y puntos de entrega',
  CONFIRMAR_ENTREGAS: 'Confirmar entregas',
  GESTIONAR_ALERTAS: 'Gestionar las reglas de alerta',
  GESTIONAR_INDICADORES: 'Gestionar los indicadores de la torre',
})
