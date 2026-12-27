import { useParams } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { fechaHoraLarga as fecha } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import {
  etiquetaEstadoAlerta,
  etiquetaSeveridad,
  etiquetaTipoAlerta,
  nivelSeveridad,
  tonoSeveridad,
} from '../../shared/ui/etiquetas'
import { CabeceraFicha } from './CabeceraFicha'
import { Recorrido } from './Recorrido'
import { useVehicleAlerts, useVehicleDetail, type VehicleAlert } from './vehiculoApi'
import './vehiculo.css'

/** La velocidad y la señal se quedan viejas: se vuelven a pedir mientras se mira la ficha. */
export const REFRESCO_FICHA_MS = 10_000

function Alertas({ id }: { id: string }) {
  const alertas = useVehicleAlerts(id)
  return (
    <section className="ficha__tarjeta" aria-label="Alertas del vehículo">
      <h2 className="a-h2">Alertas</h2>
      {alertas.isPending && <p role="status">Cargando alertas…</p>}
      {alertas.isError && <p role="alert">{alertas.error.message}</p>}
      {alertas.data?.length === 0 && <p className="muted">Sin alertas.</p>}
      {alertas.data && alertas.data.length > 0 && (
        <ul className="ficha__alertas">
          {alertas.data.map((a: VehicleAlert) => (
            <li key={a.id} className={`is-${tonoSeveridad(a.severity)}`}>
              <span className="tipo">
                {etiquetaTipoAlerta(a.type)}
                {a.ruleName && ` · ${a.ruleName}`}
              </span>
              <span className={`a-sev lv${nivelSeveridad(a.severity)}`}>
                <span className="bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {etiquetaSeveridad(a.severity)}
              </span>
              <span className="muted">{etiquetaEstadoAlerta(a.status)}</span>
              <time className="muted num" dateTime={a.triggeredAt}>
                {fecha(a.triggeredAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** La ficha no se pudo abrir: qué pasó, y por dónde seguir. */
function SinFicha({ error, onReintentar }: { error: Error; onReintentar: () => void }) {
  // Un identificador mal escrito responde 400: para quien mira es lo mismo que no existir.
  const noExiste = esApiError(error) && (error.status === 404 || error.status === 400)
  return (
    <section className="pagina ficha ficha--aviso">
      <h1 className="a-h1">
        {noExiste ? 'Vehículo no encontrado' : 'No se pudo cargar el vehículo'}
      </h1>
      <p role="alert">
        {noExiste ? 'Puede que el enlace esté incompleto o que ya no exista.' : error.message}
      </p>
      <div className="ficha__acciones">
        {!noExiste && (
          <Boton icono="reintentar" variante="primaria" tamano="alto" onClick={onReintentar}>
            Reintentar
          </Boton>
        )}
        <EnlaceInterno a="/flota" icono="volver" tamano="alto">
          Volver a la torre
        </EnlaceInterno>
      </div>
    </section>
  )
}

export function VehiculoPage() {
  const { id = '' } = useParams()
  const detalle = useVehicleDetail(id, { refrescarCada: REFRESCO_FICHA_MS })

  // Con datos en pantalla, un refresco que falla no borra la ficha.
  const v = detalle.data
  if (!v) {
    if (detalle.isError) {
      return <SinFicha error={detalle.error} onReintentar={() => void detalle.refetch()} />
    }
    return (
      <p role="status" className="pagina">
        Cargando vehículo…
      </p>
    )
  }
  return (
    <div className="pagina ficha">
      <CabeceraFicha v={v} />
      {detalle.isError && (
        <p role="status" className="ficha__aviso is-wa">
          No se pudo actualizar. Se muestran los últimos datos recibidos.
        </p>
      )}
      <div className="ficha__rejilla">
        <Recorrido key={id} id={id} />
        <Alertas id={id} />
      </div>
    </div>
  )
}
