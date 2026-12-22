import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { useTienePermiso } from '../auth/sessionStore'
import { listarAlertas, reconocerAlerta, TAMANO_PAGINA } from './alertasApi'

/** Las alertas aún no llegan por el stream SSE (G-WPT-023): se consulta cada 10 s. */
export const REFRESCO_MS = 10_000
const CLAVE = ['alertas'] as const

function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : 'Error desconocido'
}

export function AlertasPage() {
  const [page, setPage] = useState(0)
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const queryClient = useQueryClient()
  const consulta = useQuery({
    queryKey: [...CLAVE, page],
    queryFn: () => listarAlertas(page),
    refetchInterval: REFRESCO_MS,
  })
  const reconocer = useMutation({
    mutationFn: reconocerAlerta,
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  })

  const datos = consulta.data
  const paginas = datos ? Math.max(1, Math.ceil(datos.total / TAMANO_PAGINA)) : 1
  const yaReconocida = esApiError(reconocer.error) && reconocer.error.status === 409

  return (
    <section>
      <h1>Alertas</h1>
      {reconocer.isError && (
        <p role="alert">
          {yaReconocida ? 'La alerta ya fue reconocida.' : mensaje(reconocer.error)}
        </p>
      )}
      {consulta.isPending && <p>Cargando alertas…</p>}
      {consulta.isError && <p role="alert">{mensaje(consulta.error)}</p>}
      {datos && datos.items.length === 0 && <p>No hay alertas abiertas.</p>}
      {datos && datos.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Severidad</th>
              <th>Estado</th>
              <th>Vehículo</th>
              <th>Fecha</th>
              {puedeReconocer && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {datos.items.map((a) => (
              <tr key={a.id}>
                <td>{a.type}</td>
                <td>{a.severity}</td>
                <td>{a.status}</td>
                <td>
                  <Link to={`/vehiculos/${a.vehicleId}`}>{a.vehicleId}</Link>
                </td>
                <td>{a.triggeredAt ? new Date(a.triggeredAt).toLocaleString() : '—'}</td>
                {puedeReconocer && (
                  <td>
                    {a.status === 'ACTIVE' && (
                      <button
                        type="button"
                        disabled={reconocer.isPending}
                        onClick={() => reconocer.mutate(a.id)}
                      >
                        Reconocer
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {datos && paginas > 1 && (
        <nav aria-label="Paginación">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Anterior
          </button>
          <span>
            Página {page + 1} de {paginas}
          </span>
          <button type="button" disabled={page + 1 >= paginas} onClick={() => setPage(page + 1)}>
            Siguiente
          </button>
        </nav>
      )}
    </section>
  )
}
