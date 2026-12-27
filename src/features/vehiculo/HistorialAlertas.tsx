import { fechaHora } from '../../shared/tiempo'
import { etiquetaTipoAlerta } from '../../shared/ui/etiquetas'
import { Paginador } from '../../shared/ui/Paginador'
import { useFilasNuevas } from '../../shared/ui/useFilasNuevas'
import { usePaginaEnPantalla } from '../../shared/ui/usePaginacion'
import { explicarAlerta, tituloDeAlerta } from '../alertas/explicarAlerta'
import { useAhora } from '../flota/useAhora'
import { cuantoDuro, DIAS_RESUMEN, porFecha, resumirSemana } from './historial'
import { Seccion } from './Seccion'
import type { VehicleAlert } from './vehiculoApi'

function Fecha({ iso }: { iso: string }) {
  return (
    <time className="num" dateTime={iso}>
      {fechaHora(iso)}
    </time>
  )
}

function Semana({ alertas }: { alertas: VehicleAlert[] }) {
  const ahora = useAhora()
  const resumen = resumirSemana(alertas, ahora)
  if (resumen.length === 0) {
    const ultima = [...alertas].sort(porFecha)[0]
    return (
      <p className="ficha__semana-vacia">
        <strong>Sin alertas en los últimos {DIAS_RESUMEN} días.</strong>
        {ultima && (
          <>
            {' '}
            Hay historial anterior: la última fue el <Fecha iso={ultima.triggeredAt} />.
          </>
        )}
      </p>
    )
  }
  return (
    <table className="ficha__resumen">
      <caption className="a-cap">Últimos {DIAS_RESUMEN} días</caption>
      <thead>
        <tr>
          <th scope="col">Qué pasó</th>
          <th scope="col">Veces</th>
          <th scope="col">Última vez</th>
        </tr>
      </thead>
      <tbody>
        {resumen.map((r) => (
          <tr key={r.type}>
            <th scope="row">{etiquetaTipoAlerta(r.type)}</th>
            <td className="num">{r.veces}</td>
            <td>
              <Fecha iso={r.ultima} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Resueltas({ alertas }: { alertas: VehicleAlert[] }) {
  const resueltas = alertas.filter((a) => a.status === 'RESOLVED').sort(porFecha)
  const pag = usePaginaEnPantalla(resueltas)
  const nuevas = useFilasNuevas(pag.visibles.map((a) => a.id))
  if (resueltas.length === 0) return null
  return (
    <details className="ficha__resueltas">
      <summary>Ver alertas resueltas ({resueltas.length})</summary>
      <ul>
        {pag.visibles.map((a) => {
          const duracion = cuantoDuro(a)
          return (
            <li key={a.id} className={nuevas.has(a.id) ? 'fila-nueva' : undefined}>
              <p>
                <strong>{tituloDeAlerta(a)}</strong>
                {' · '}
                {explicarAlerta(a)}
              </p>
              <p className="muted">
                <Fecha iso={a.triggeredAt} />
                {duracion && ` · duró ${duracion}`}
              </p>
            </li>
          )
        })}
      </ul>
      <Paginador pagina={pag.pagina} total={pag.total} onCambio={pag.irA} />
    </details>
  )
}

/** Lo que ya pasó: primero resumido por tipo y, a pedido, una por una. */
export function HistorialAlertas({ alertas }: { alertas: VehicleAlert[] }) {
  return (
    <Seccion titulo="Historial de alertas">
      {alertas.length === 0 ? (
        <p className="muted">Este vehículo no ha tenido alertas.</p>
      ) : (
        <>
          <Semana alertas={alertas} />
          <Resueltas alertas={alertas} />
        </>
      )}
    </Seccion>
  )
}
