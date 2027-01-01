import { describe, expect, it } from 'vitest'
import { PERMISSIONS } from '../../features/auth/permissions'
import {
  etiquetaEstadoAlerta,
  etiquetaEstadoEntrega,
  etiquetaEstadoVehiculo,
  etiquetaMotivoNoEntrega,
  etiquetaPermiso,
  etiquetaSeveridad,
  etiquetaTipoAlerta,
  nivelSeveridad,
  tonoEstadoVehiculo,
  tonoSeveridad,
} from './etiquetas'

describe('etiquetas en español', () => {
  it.each([
    ['SPEEDING', 'Exceso de velocidad'],
    ['GEOFENCE_EXIT', 'Salida de zona'],
    ['LONG_STOP', 'Parada prolongada'],
    ['NO_SIGNAL', 'Sin señal'],
    ['DELIVERY_DELAYED', 'Entrega retrasada'],
    ['PICO_Y_PLACA', 'Pico y placa'],
  ])('traduce el tipo de alerta %s', (tipo, esperado) => {
    expect(etiquetaTipoAlerta(tipo)).toBe(esperado)
  })

  it('traduce severidad, estado de alerta, de vehículo y de entrega', () => {
    expect(etiquetaSeveridad('HIGH')).toBe('Alta')
    expect(etiquetaSeveridad('MEDIUM')).toBe('Media')
    expect(etiquetaSeveridad('LOW')).toBe('Baja')
    expect(etiquetaEstadoAlerta('ACTIVE')).toBe('Sin reconocer')
    expect(etiquetaEstadoVehiculo('MAINTENANCE')).toBe('Mantenimiento')
    expect(etiquetaEstadoEntrega('IN_TRANSIT')).toBe('En tránsito')
  })

  it.each([
    ['RECIPIENT_ABSENT', 'Destinatario ausente'],
    ['WRONG_ADDRESS', 'Dirección incorrecta'],
    ['REJECTED', 'Rechazado'],
    ['DAMAGED', 'Dañado'],
    ['NO_TIME', 'Sin tiempo'],
    ['NOT_LOADED', 'No cargado'],
  ])('traduce el motivo de no entrega %s', (motivo, esperado) => {
    expect(etiquetaMotivoNoEntrega(motivo)).toBe(esperado)
  })

  it.each(PERMISSIONS)('el permiso %s tiene etiqueta en español', (permiso) => {
    expect(etiquetaPermiso(permiso)).not.toBe(permiso)
  })

  it('un valor desconocido se muestra como texto corriente y uno ausente como raya', () => {
    expect(etiquetaTipoAlerta('NUEVO_TIPO')).toBe('Nuevo tipo')
    expect(etiquetaTipoAlerta('PBA-1234')).toBe('PBA-1234')
    expect(etiquetaEstadoEntrega(null)).toBe('—')
  })

  it('asigna nivel y tono a la severidad y al estado del vehículo', () => {
    expect(nivelSeveridad('HIGH')).toBe(3)
    expect(nivelSeveridad('MEDIUM')).toBe(2)
    expect(nivelSeveridad('LOW')).toBe(1)
    expect(nivelSeveridad('X')).toBe(0)
    expect(tonoSeveridad('HIGH')).toBe('er')
    expect(tonoSeveridad('LOW')).toBe('ne')
    expect(tonoEstadoVehiculo('ACTIVE')).toBe('in')
    expect(tonoEstadoVehiculo('IDLE')).toBe('ok')
    expect(tonoEstadoVehiculo('DECOMMISSIONED')).toBe('ne')
  })
})
