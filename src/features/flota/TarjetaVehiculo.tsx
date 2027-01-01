import type { Ref } from 'react'
import { Link, useNavigate } from 'react-router'
import { fechaHora } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import {
  etiquetaEstadoAlerta,
  etiquetaEstadoVehiculo,
  tonoEstadoVehiculo,
  tonoSeveridad,
} from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { Tacometro } from '../../shared/ui/Tacometro'
import type { Alert } from '../alertas/alertasApi'
import { explicarAlerta, tituloDeAlerta } from '../alertas/explicarAlerta'
import { porGravedad } from '../alertas/porGravedad'
import { ReconocerAlerta } from '../alertas/ReconocerAlerta'
import { rumboEnPalabras } from '../vehiculo/rumbo'
import { conductorDe, entregaDe } from '../vehiculo/textos'
import {
  useVehicleAlerts,
  useVehicleDetail,
  type VehicleAlert,
  type VehicleDetail,
} from '../vehiculo/vehiculoApi'
import { useFlotaStore } from './flotaStore'
import { haceCuanto, tieneSenal } from './listaFlota'
import { idDeAlerta, useSeleccionStore, type AlertaElegida } from './seleccionStore'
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

/** Lo que la torre ya tiene cargado; con `parcial` puede haber más de lo que se ve. */
export interface AlertasDeLaTorre {
  items: readonly Alert[] | undefined
  parcial: boolean
}

/** En la vista previa: si hay un problema, cuántos y cuál es el peor. */
function Problemas({ id, torre, ahora }: { id: string; torre: AlertasDeLaTorre; ahora: number }) {
  if (!torre.items) return null
  const delVehiculo = torre.items.filter((a) => a.vehicleId === id).sort(porGravedad)
  const peor = delVehiculo[0]
  if (!peor) return torre.parcial ? null : <p className="muted">Sin alertas abiertas.</p>
  const cuantas = delVehiculo.length
  return (
    <div className={`tarjeta__foco is-${tonoSeveridad(peor.severity)}`}>
      <p className="tarjeta__linea">
        <strong>
          {torre.parcial && 'Al menos '}
          {cuantas === 1 ? '1 alerta abierta' : `${cuantas} alertas abiertas`}
        </strong>
        <Severidad valor={peor.severity} />
      </p>
      <p>{explicarAlerta(peor, ahora)}</p>
    </div>
  )
}

function AlertaDesplegada({
  alerta,
  placa,
  conductor,
  ahora,
}: {
  alerta: VehicleAlert
  placa: string
  conductor: string
  ahora: number
}) {
  return (
    <section
      className={`tarjeta__foco is-${tonoSeveridad(alerta.severity)}`}
      aria-label="Alerta seleccionada"
      data-foco="alerta"
      tabIndex={-1}
    >
      <div className="tarjeta__linea">
        <h3 className="tarjeta__foco-tipo" data-foco="titulo" tabIndex={-1}>
          {tituloDeAlerta(alerta)}
        </h3>
        <Severidad valor={alerta.severity} />
      </div>
      <p>{explicarAlerta(alerta, ahora)}</p>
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
      <ReconocerAlerta alerta={alerta} titulo={tituloDeAlerta(alerta)} placa={placa} />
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
                data-foco="alerta"
                onClick={() => fijar(id, a)}
              >
                <span>{explicarAlerta(a, ahora)}</span>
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
        <Link className="tarjeta__mas" to={`/vehiculos/${id}`}>
          y {alertas.length - MAXIMO_ALERTAS} más
        </Link>
      )}
    </section>
  )
}

interface Props {
  id: string
  /** La fijada se queda, se puede cerrar y trae las alertas; la otra solo acompaña al puntero. */
  fijada: boolean
  seleccionada: AlertaElegida
  /** Horario de la restricción si hoy tiene pico y placa. */
  picoHoy: string | null
  torre: AlertasDeLaTorre
  onCerrar: () => void
  ref?: Ref<HTMLElement>
}

/** Un vehículo de un vistazo, sin salir de la torre. */
export function TarjetaVehiculo(props: Props) {
  const { id, fijada, seleccionada, picoHoy, torre, onCerrar, ref } = props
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
  // El detalle es más reciente que la instantánea, y es de donde sale la entrega que se muestra.
  const estado = detalle.data?.status ?? vehiculo.status
  // La copia guardada al pulsarla vale mientras llega la lista; después manda la lista. De un
  // enlace llega solo el id: se muestra cuando la lista lo trae.
  const idElegida = idDeAlerta(seleccionada)
  const desplegada =
    alertas.data?.find((a) => a.id === idElegida) ??
    (typeof seleccionada === 'string' ? null : seleccionada)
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
      <div className="tarjeta__cuerpo" data-foco="bloque">
        <p className="tarjeta__estado">
          <span className={`a-badge is-${tonoEstadoVehiculo(estado)}`}>
            {etiquetaEstadoVehiculo(estado)}
          </span>
          {detalle.data && (
            <span className="muted">{detalle.data.typeName ?? detalle.data.type}</span>
          )}
        </p>
        {!fijada && <Problemas id={id} torre={torre} ahora={ahora} />}
        {desplegada && (
          <AlertaDesplegada
            key={desplegada.id}
            alerta={desplegada}
            placa={vehiculo.plate}
            conductor={conductor}
            ahora={ahora}
          />
        )}
        <Tacometro
          velocidad={vehiculo.speedKmh}
          enVivo={conSenal}
          limite={vehiculo.speedLimitKmh}
          zona={vehiculo.speedLimitZone}
        />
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
          <p className="muted">Pulsa el círculo para fijar la tarjeta y ver más.</p>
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
