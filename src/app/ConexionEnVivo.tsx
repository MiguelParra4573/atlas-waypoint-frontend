import { useFlotaStore } from '../features/flota/flotaStore'
import type { EstadoConexion } from '../features/flota/types'

const ESTADO: Record<EstadoConexion, { texto: string; tono: string }> = {
  conectado: { texto: 'EN VIVO', tono: 'is-ok' },
  conectando: { texto: 'CONECTANDO…', tono: 'is-ne' },
  esperando: { texto: 'LÍMITE ALCANZADO, ESPERANDO…', tono: 'is-wa' },
  reconectando: { texto: 'RECONECTANDO…', tono: 'is-wa' },
}

/** Estado del stream de la flota en la cabecera. */
export function ConexionEnVivo() {
  const conexion = useFlotaStore((s) => s.conexion)
  const { texto, tono } = ESTADO[conexion]
  return (
    <span role="status" className={`layout__conexion ${tono}`}>
      <span className="a-dot" aria-hidden="true" />
      {texto}
    </span>
  )
}
