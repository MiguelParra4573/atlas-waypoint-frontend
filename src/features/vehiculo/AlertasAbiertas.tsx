import { fechaHora } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { tonoSeveridad } from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { explicarAlerta, tituloDeAlerta } from '../alertas/explicarAlerta'
import { porGravedad } from '../alertas/porGravedad'
import { ReconocerAlerta } from '../alertas/ReconocerAlerta'
import { haceCuanto } from '../flota/listaFlota'
import { useAhora } from '../flota/useAhora'
import { Fallo } from './Fallo'
import { Seccion } from './Seccion'
import type { VehicleAlert } from './vehiculoApi'

function Abierta({ alerta, placa, ahora }: { alerta: VehicleAlert; placa: string; ahora: number }) {
  return (
    <li
      className={`ficha__abierta is-${tonoSeveridad(alerta.severity)}`}
      data-foco="alerta"
      tabIndex={-1}
    >
      <div className="ficha__linea">
        <h3>{tituloDeAlerta(alerta)}</h3>
        <Severidad valor={alerta.severity} />
      </div>
      <p>{explicarAlerta(alerta, ahora)}</p>
      <p className="muted">
        Desde <time dateTime={alerta.triggeredAt}>{fechaHora(alerta.triggeredAt)}</time> (
        {haceCuanto(alerta.triggeredAt, ahora, 'sin fecha')})
        {alerta.status === 'ACKNOWLEDGED' && ' · Reconocida'}
      </p>
      <ReconocerAlerta alerta={alerta} titulo={tituloDeAlerta(alerta)} placa={placa} />
    </li>
  )
}

interface Props {
  placa: string
  /** `undefined` mientras no hay respuesta. */
  alertas: VehicleAlert[] | undefined
  error: boolean
  onReintentar: () => void
}

/** Lo que el vehículo tiene sin resolver, lo más grave primero. */
export function AlertasAbiertas({ placa, alertas, error, onReintentar }: Props) {
  const ahora = useAhora()
  const abiertas = alertas?.filter((a) => a.status !== 'RESOLVED').sort(porGravedad)
  return (
    <Seccion titulo="Alertas abiertas" className="ficha__abiertas">
      {!abiertas && !error && <p role="status">Cargando alertas…</p>}
      {!abiertas && error && <Fallo que="las alertas" onReintentar={onReintentar} />}
      {abiertas && error && (
        <div role="status" className="ficha__aviso ficha__aviso--alertas is-wa">
          <span>No se pudieron actualizar las alertas. Se muestran las últimas recibidas.</span>
          <Boton icono="reintentar" tamano="alto" onClick={onReintentar}>
            Reintentar
          </Boton>
        </div>
      )}
      {abiertas?.length === 0 && <p className="muted">No hay nada pendiente en este vehículo.</p>}
      {abiertas && abiertas.length > 0 && (
        <>
          <p className="muted ficha__cuenta">
            {abiertas.length} {abiertas.length === 1 ? 'abierta' : 'abiertas'}
          </p>
          {/* Con foco propio para recorrerla con el teclado cuando no cabe entera. */}
          <ul tabIndex={0} aria-label="Lista de alertas abiertas">
            {abiertas.map((a) => (
              <Abierta key={a.id} alerta={a} placa={placa} ahora={ahora} />
            ))}
          </ul>
        </>
      )}
    </Seccion>
  )
}
