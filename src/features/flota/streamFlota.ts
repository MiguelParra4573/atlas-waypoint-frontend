import type { QueryClient } from '@tanstack/react-query'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { CLAVE_TOTALES } from '../alertas/alertasQueries'
import { useSessionStore } from '../auth/sessionStore'
import { API_URL } from '../../shared/api/config'
import { SesionCerrada } from '../../shared/api/entrePestanas'
import { esFalloTransitorio, leerRetryAfter } from '../../shared/api/problem'
import { refreshAccessToken } from '../../shared/api/http'
import { aplicarEventoNombrado } from './eventosCache'
import { pedirSnapshot } from './flotaApi'
import { useFlotaStore } from './flotaStore'
import type { EventoDeFlota } from './types'

const ESPERA_MS = 2000
/** Cuánto se juntan los avisos del stream antes de volver a pedir algo al backend. */
export const AGRUPAR_MS = 2000

/** Muchos avisos seguidos acaban en una sola acción, como mucho una cada `AGRUPAR_MS`. */
function agrupar(accion: () => void, senal: AbortSignal): () => void {
  let reloj: ReturnType<typeof setTimeout> | undefined
  senal.addEventListener('abort', () => clearTimeout(reloj))
  return () => {
    reloj ??= setTimeout(() => {
      reloj = undefined
      accion()
    }, AGRUPAR_MS)
  }
}

class StreamNoAutorizado extends Error {}
class StreamCerrado extends Error {}
class StreamLimitado extends Error {
  readonly esperaMs: number | null
  constructor(esperaMs: number | null) {
    super('Stream: HTTP 429')
    this.esperaMs = esperaMs
  }
}

function esperar(ms: number, senal: AbortSignal): Promise<void> {
  return new Promise((resolver) => {
    const t = setTimeout(resolver, ms)
    senal.addEventListener('abort', () => {
      clearTimeout(t)
      resolver()
    })
  })
}

/**
 * Mantiene abierto `GET /fleet/stream` hasta que se aborte la señal. Si el stream cierra (el
 * backend lo hace al vencer el token) o responde 401, renueva el token y reconecta enviando el
 * último `Last-Event-ID` recibido. Si el backend rechaza el refresh, cierra la sesión y termina; si
 * el fallo es pasajero, espera y vuelve a intentarlo.
 */
export async function mantenerStream(
  senal: AbortSignal,
  cliente: QueryClient,
  espera = ESPERA_MS,
): Promise<void> {
  const { setConexion, aplicarEvento } = useFlotaStore.getState()
  const pedirTotales = agrupar(
    () => void cliente.invalidateQueries({ queryKey: CLAVE_TOTALES }),
    senal,
  )
  // Una entrega cambia el estado de su vehículo, y el evento no lo dice: hay que volver a leerlo.
  const releerEstados = agrupar(() => {
    void cliente.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'vehiculo' && queryKey[2] === 'detalle',
    })
    pedirSnapshot().then(
      (posiciones) => {
        if (!senal.aborted) useFlotaStore.getState().refrescar(posiciones)
      },
      // Sin respuesta quedan los datos que había; el siguiente evento lo reintenta.
      () => {},
    )
  }, senal)
  let ultimoId: string | null = null
  while (!senal.aborted) {
    try {
      const token = useSessionStore.getState().accessToken
      const headers: Record<string, string> = { Accept: 'text/event-stream' }
      if (token) headers['Authorization'] = `Bearer ${token}`
      if (ultimoId) headers['Last-Event-ID'] = ultimoId
      // Secuencial a propósito: una conexión a la vez, la siguiente solo cuando cae la anterior.
      // oxlint-disable-next-line no-await-in-loop
      await fetchEventSource(`${API_URL}/fleet/stream`, {
        signal: senal,
        credentials: 'include',
        openWhenHidden: true,
        headers,
        onopen: async (respuesta) => {
          if (respuesta.status === 401) throw new StreamNoAutorizado()
          if (respuesta.status === 429) {
            const s = leerRetryAfter(respuesta.headers)
            throw new StreamLimitado(s === null ? null : s * 1000)
          }
          if (!respuesta.ok) throw new Error(`Stream: HTTP ${respuesta.status}`)
          setConexion('conectado')
        },
        onmessage: (mensaje) => {
          if (mensaje.id) ultimoId = mensaje.id
          if (!mensaje.data) return
          try {
            const datos: unknown = JSON.parse(mensaje.data)
            if (mensaje.event === 'alert') pedirTotales()
            if (mensaje.event === 'delivery') releerEstados()
            if (aplicarEventoNombrado(cliente, mensaje.event, datos)) return
            aplicarEvento(datos as EventoDeFlota)
          } catch {
            // Un evento mal formado no debe tumbar la conexión.
          }
        },
        onclose: () => {
          throw new StreamCerrado()
        },
        onerror: (error) => {
          throw error
        },
      })
    } catch (error) {
      if (senal.aborted) return
      setConexion(error instanceof StreamLimitado ? 'esperando' : 'reconectando')
      if (error instanceof StreamNoAutorizado || error instanceof StreamCerrado) {
        try {
          // oxlint-disable-next-line no-await-in-loop
          const r = await refreshAccessToken()
          useSessionStore.getState().setAccessToken(r.accessToken, r.mustChangePassword)
        } catch (fallo) {
          // Quien cerró la sesión ya limpió el estado.
          if (fallo instanceof SesionCerrada) return
          if (!esFalloTransitorio(fallo)) {
            useSessionStore.getState().clear()
            return
          }
          // oxlint-disable-next-line no-await-in-loop
          await esperar(espera, senal)
        }
      } else {
        // oxlint-disable-next-line no-await-in-loop
        await esperar(error instanceof StreamLimitado ? (error.esperaMs ?? espera) : espera, senal)
      }
    }
  }
}
