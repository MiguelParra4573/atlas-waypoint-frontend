import type { Ref } from 'react'
import { useNavigate } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { fechaHora } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import {
  etiquetaEstadoAlerta,
  etiquetaEstadoEntrega,
  etiquetaEstadoVehiculo,
  etiquetaTipoAlerta,
  tonoEstadoVehiculo,
  tonoSeveridad,
} from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { Tacometro } from '../../shared/ui/Tacometro'
import { useReconocerAlerta } from '../alertas/alertasQueries'
import { explicarAlerta } from '../alertas/explicarAlerta'
import { porGravedad } from '../alertas/porGravedad'
import { useTienePermiso } from '../auth/sessionStore'
import { rumboEnPalabras } from '../vehiculo/rumbo'
import {
  useVehicleAlerts,
  useVehicleDetail,
  type VehicleAlert,
  type VehicleDetail,
} from '../vehiculo/vehiculoApi'
import { useFlotaStore } from './flotaStore'
import { haceCuanto, tieneSenal } from './listaFlota'
import { useSeleccionStore } from './seleccionStore'
import { useAhora } from './useAhora'
import './tarjeta.css'

/** Cuántas alertas abiertas se listan antes de «y N más». */
const MAXIMO_ALERTAS = 3

const desde = (alerta: VehicleAlert, ahora: number) =>
  haceCuanto(alerta.triggeredAt, ahora, 'sin fecha')

/** Un dato del detalle mientras llega, si falló o cuando ya está. */
function delDetalle(
  consulta: { data: VehicleDetail | undefined; isError: boolean },
  leer: (d: VehicleDetail) => string,
): string {
  if (consulta.data) return leer(consulta.data)
  return consulta.isError ? 'No se pudo cargar' : 'Cargando…'
}

const conductorDe = (d: VehicleDetail) => d.driverName ?? 'Sin conductor asignado'

function entregaDe(d: VehicleDetail): string {
  if (!d.deliveryId) return 'Sin entrega en curso'
  return d.deliveryStatus ? etiquetaEstadoEntrega(d.deliveryStatus) : 'En curso'
}

function AlertaDesplegada({
  alerta,
  conductor,
  ahora,
}: {
  alerta: VehicleAlert
  conductor: string
  ahora: number
}) {
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const reconocer = useReconocerAlerta()
  const yaReconocida = esApiError(reconocer.error) && reconocer.error.status === 409
  return (
    <section
      className={`tarjeta__foco is-${tonoSeveridad(alerta.severity)}`}
      aria-label="Alerta seleccionada"
    >
      <div className="tarjeta__linea">
        <h3 className="tarjeta__foco-tipo">
          {etiquetaTipoAlerta(alerta.type)}
          {alerta.ruleName && ` · ${alerta.ruleName}`}
        </h3>
        <Severidad valor={alerta.severity} />
      </div>
      <p>{explicarAlerta(alerta)}</p>
      <dl className="a-kv">
        <dt>Desde</dt>
        <dd>
          {alerta.triggeredAt
            ? `${fechaHora(alerta.triggeredAt)} (${desde(alerta, ahora)})`
            : 'Sin fecha'}
        </dd>
        <dt>Conductor</dt>
        <dd>{conductor}</dd>
        <dt>Situación</dt>
        <dd>{etiquetaEstadoAlerta(alerta.status)}</dd>
      </dl>
      {reconocer.isError && (
        <p role="alert">
          {yaReconocida ? 'La alerta ya fue reconocida.' : reconocer.error.message}
        </p>
      )}
      {puedeReconocer && alerta.status === 'ACTIVE' && (
        <Boton
          icono="confirmar"
          disabled={reconocer.isPending}
          onClick={() => reconocer.mutate(alerta.id)}
        >
          Reconocer
        </Boton>
      )}
    </section>
  )
}

function AlertasAbiertas({
  id,
  alertas,
  cargando,
  error,
  conSeleccion,
  ahora,
}: {
  id: string
  alertas: VehicleAlert[] | null
  cargando: boolean
  error: boolean
  conSeleccion: boolean
  ahora: number
}) {
  const fijar = useSeleccionStore((s) => s.fijar)
  const titulo = conSeleccion ? 'Otras alertas abiertas' : 'Alertas abiertas'
  return (
    <section className="tarjeta__alertas" aria-label={titulo}>
      <h3 className="a-cap">{titulo}</h3>
      {cargando && <p className="muted">Cargando alertas…</p>}
      {error && <p role="alert">No se pudieron cargar las alertas.</p>}
      {alertas?.length === 0 && (
        <p className="muted">{conSeleccion ? 'No hay más.' : 'Ninguna.'}</p>
      )}
      {alertas && alertas.length > 0 && (
        <ul>
          {alertas.slice(0, MAXIMO_ALERTAS).map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={`tarjeta__alerta is-${tonoSeveridad(a.severity)}`}
                onClick={() => fijar(id, a)}
              >
                <span>{explicarAlerta(a)}</span>
                <span className="tarjeta__linea muted">
                  <span>
                    {desde(a, ahora)}
                    {a.status === 'ACKNOWLEDGED' && ' · Reconocida'}
                  </span>
                  <Severidad valor={a.severity} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {alertas && alertas.length > MAXIMO_ALERTAS && (
        <p className="muted">y {alertas.length - MAXIMO_ALERTAS} más</p>
      )}
    </section>
  )
}

interface Props {
  id: string
  /** La fijada se queda, se puede cerrar y trae las alertas; la otra solo acompaña al puntero. */
  fijada: boolean
  seleccionada: VehicleAlert | null
  /** Horario de la restricción si hoy tiene pico y placa. */
  picoHoy: string | null
  onCerrar: () => void
  ref?: Ref<HTMLElement>
}

/** Un vehículo de un vistazo, sin salir de la torre. */
export function TarjetaVehiculo({ id, fijada, seleccionada, picoHoy, onCerrar, ref }: Props) {
  const navegar = useNavigate()
  const vehiculo = useFlotaStore((s) => s.vehiculos[id])
  const detalle = useVehicleDetail(id, { staleTime: 30_000 })
  const alertas = useVehicleAlerts(id, { enabled: fijada })
  const ahora = useAhora(5_000)
  const entrarTarjeta = useSeleccionStore((s) => s.entrarTarjeta)
  const salirTarjeta = useSeleccionStore((s) => s.salirTarjeta)

  if (!vehiculo) return null
  const conSenal = tieneSenal(vehiculo, ahora)
  const conductor = delDetalle(detalle, conductorDe)
  // La copia guardada al pulsarla vale mientras llega la lista; después manda la lista.
  const desplegada =
    seleccionada && (alertas.data?.find((a) => a.id === seleccionada.id) ?? seleccionada)
  const abiertas = alertas.data
    ? alertas.data
        .filter((a) => a.status !== 'RESOLVED' && a.id !== desplegada?.id)
        .sort(porGravedad)
    : null

  return (
    <section
      ref={ref}
      className="tarjeta"
      role="dialog"
      aria-label={`Vehículo ${vehiculo.plate}`}
      tabIndex={-1}
      onMouseEnter={entrarTarjeta}
      onMouseLeave={salirTarjeta}
    >
      <header className="tarjeta__cab">
        <h2 className="a-placa a-placa--grande">{vehiculo.plate}</h2>
        {fijada && (
          <button
            type="button"
            className="a-icon-btn tarjeta__cerrar"
            aria-label="Cerrar"
            onClick={onCerrar}
          >
            <span className="i i-20 i-x" aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="tarjeta__cuerpo">
        <p className="tarjeta__estado">
          <span className={`a-badge is-${tonoEstadoVehiculo(vehiculo.status)}`}>
            {etiquetaEstadoVehiculo(vehiculo.status)}
          </span>
          {detalle.data && (
            <span className="muted">{detalle.data.typeName ?? detalle.data.type}</span>
          )}
        </p>
        {desplegada && (
          <AlertaDesplegada
            key={desplegada.id}
            alerta={desplegada}
            conductor={conductor}
            ahora={ahora}
          />
        )}
        <Tacometro velocidad={vehiculo.speedKmh} enVivo={conSenal} />
        <dl className="a-kv">
          {!desplegada && (
            <>
              <dt>Conductor</dt>
              <dd>{conductor}</dd>
            </>
          )}
          <dt>Entrega actual</dt>
          <dd>{delDetalle(detalle, entregaDe)}</dd>
          <dt>Última señal</dt>
          <dd>
            {haceCuanto(vehiculo.ts, ahora)}
            {!conSenal && ' · sin señal'}
          </dd>
          <dt>Rumbo</dt>
          <dd>{rumboEnPalabras(vehiculo.headingDeg)}</dd>
        </dl>
        {picoHoy !== null && (
          <p className="tarjeta__pico is-wa">
            <span className="i i-alert" aria-hidden="true" />
            Pico y placa hoy: {picoHoy}
          </p>
        )}
        {fijada ? (
          <AlertasAbiertas
            id={id}
            alertas={abiertas}
            cargando={alertas.isPending}
            error={alertas.isError}
            conSeleccion={desplegada !== null}
            ahora={ahora}
          />
        ) : (
          <p className="muted">Pulsa el círculo para fijar la tarjeta y ver sus alertas.</p>
        )}
      </div>
      <footer className="tarjeta__pie">
        <Boton icono="revisar" variante="primaria" onClick={() => void navegar(`/vehiculos/${id}`)}>
          Ver detalle
        </Boton>
      </footer>
    </section>
  )
}
