import type { Filtro } from '../../../shared/ui/filtros'
import { coincideTexto, filtroDeActivos, pasaActivo } from '../../../shared/ui/filtrosComunes'
import { antiguedadMs, SIN_SENAL_MS } from '../../flota/listaFlota'
import type { Dispositivo } from './gpsApi'
import { rechazoVigente } from './textos'

export type ParametroDeDispositivos = 'q' | 'estado' | 'vehiculo' | 'senal' | 'modelo' | 'celular'

/** Los modelos salen de los dispositivos registrados: el servidor no guarda un catálogo. */
export function filtrosDeDispositivos(
  dispositivos: readonly Dispositivo[],
): Filtro<ParametroDeDispositivos>[] {
  const modelos = [...new Set(dispositivos.map((d) => d.model))].toSorted((a, b) =>
    a.localeCompare(b, 'es'),
  )
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por IMEI, modelo o placa' },
    filtroDeActivos('estado', { porDefecto: 'activos' }),
    {
      tipo: 'opciones',
      param: 'vehiculo',
      etiqueta: 'Vehículo',
      opciones: [
        { valor: 'con', etiqueta: 'Con vehículo' },
        { valor: 'sin', etiqueta: 'Sin asignar' },
      ],
    },
    {
      tipo: 'opciones',
      param: 'senal',
      etiqueta: 'Señal',
      sinFiltro: 'Todas',
      opciones: [
        { valor: 'reciente', etiqueta: 'Con señal reciente' },
        { valor: 'perdida', etiqueta: 'Sin señal hace más de 5 min' },
        { valor: 'nunca', etiqueta: 'Nunca envió' },
        { valor: 'rechazada', etiqueta: 'Con envíos rechazados' },
      ],
    },
    {
      tipo: 'opciones',
      param: 'modelo',
      etiqueta: 'Modelo',
      secundario: true,
      opciones: modelos.map((m) => ({ valor: m, etiqueta: m })),
    },
    {
      tipo: 'opciones',
      param: 'celular',
      etiqueta: 'Dirección de celular',
      sinFiltro: 'Todos',
      secundario: true,
      opciones: [
        { valor: 'con', etiqueta: 'Con dirección de celular' },
        { valor: 'sin', etiqueta: 'Sin dirección de celular' },
      ],
    },
  ]
}

function pasaSenal(d: Dispositivo, senal: string, ahora: number): boolean {
  if (senal === 'rechazada') return rechazoVigente(d) !== null
  if (!d.lastSignal) return senal === 'nunca'
  const edad = antiguedadMs(d.lastSignal.receivedAt, ahora)
  const reciente = edad !== null && edad <= SIN_SENAL_MS
  return senal === (reciente ? 'reciente' : 'perdida')
}

export function filtrarDispositivos(
  dispositivos: readonly Dispositivo[],
  { q, estado, vehiculo, senal, modelo, celular }: Record<ParametroDeDispositivos, string | null>,
  placaDe: (d: Dispositivo) => string | null,
  ahora: number,
): Dispositivo[] {
  return dispositivos.filter(
    (d) =>
      pasaActivo(d.active, estado, 'activos') &&
      (!vehiculo || Boolean(d.vehicleId) === (vehiculo === 'con')) &&
      (!senal || pasaSenal(d, senal, ahora)) &&
      (!modelo || d.model === modelo) &&
      (!celular || d.tieneToken === (celular === 'con')) &&
      coincideTexto(q, d.imei, d.model, placaDe(d)),
  )
}
