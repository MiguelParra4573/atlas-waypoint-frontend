import { esApiError } from '../../shared/api/problem'
import { useTienePermiso } from '../auth/sessionStore'
import { TAMANO_TORRE } from './alertasApi'
import { contarSinReconocer, useAlertas, useReconocerAlerta } from './alertasQueries'
import './alertas.css'
import { TarjetaAlerta } from './TarjetaAlerta'
import { Paginador } from '../../shared/ui/Paginador'
import { usePaginacion } from '../../shared/ui/usePaginacion'

function mensaje(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No pudimos completar la acción. Inténtalo de nuevo.'
}

interface Props {
  /** Muestra los controles de paginación (página completa); la torre solo ve la primera página. */
  paginado?: boolean
  /** Placa por identificador de vehículo, para no mostrar el UUID. */
  placas?: Readonly<Record<string, string>>
}

/** Alertas abiertas con el botón Reconocer, que exige el permiso RECONOCER_ALERTAS. */
export function PanelAlertas({ paginado = false, placas }: Props) {
  const paginacion = usePaginacion()
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const consulta = useAlertas(
    paginado ? paginacion.pagina : 0,
    paginado ? paginacion.tamano : TAMANO_TORRE,
  )
  const reconocer = useReconocerAlerta()

  const datos = consulta.data
  const pagina = paginacion.limitar(consulta.isFetching ? undefined : datos?.total)
  const yaReconocida = esApiError(reconocer.error) && reconocer.error.status === 409

  return (
    <section
      className={`alertas${paginado ? ' alertas--pagina' : ''}`}
      aria-label="Alertas operativas"
    >
      <header className="alertas__cab">
        <h2 className="a-h2">Alertas operativas</h2>
        {datos && (
          <span className="alertas__cuenta num">
            {contarSinReconocer(datos.items)} sin reconocer
            {paginado && ' en esta página'}
          </span>
        )}
      </header>
      <div className="alertas__aviso">
        {reconocer.isError && (
          <p role="alert">
            {yaReconocida ? 'La alerta ya fue reconocida.' : mensaje(reconocer.error)}
          </p>
        )}
        {consulta.isPending && <p className="muted">Cargando alertas…</p>}
        {consulta.isError && <p role="alert">{mensaje(consulta.error)}</p>}
        {datos && datos.items.length === 0 && <p className="muted">No hay alertas abiertas.</p>}
      </div>
      {datos && datos.items.length > 0 && (
        <ul className="alertas__lista">
          {datos.items.map((a) => (
            <TarjetaAlerta
              key={a.id}
              alerta={a}
              placa={placas?.[a.vehicleId]}
              reconociendo={reconocer.isPending}
              onReconocer={
                puedeReconocer && a.status === 'ACTIVE' ? () => reconocer.mutate(a.id) : null
              }
            />
          ))}
        </ul>
      )}
      {paginado && datos && datos.total > 0 && (
        <div className="alertas__paginas">
          <Paginador pagina={pagina} total={datos.total} onCambio={paginacion.irA} />
        </div>
      )}
    </section>
  )
}
