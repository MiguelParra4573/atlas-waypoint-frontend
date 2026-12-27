import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esFalloTransitorio } from '../../../shared/api/problem'
import {
  CLAVE_GPS,
  obtenerConexion,
  type EstadoConexion,
  type Rechazo,
  type UltimaLectura,
  type UltimaSenal,
} from './gpsApi'

export const INTERVALO_MS = 3_000
export const DURACION_MS = 5 * 60_000
/** Una petición colgada se abandona y se vuelve a intentar. */
const LIMITE_PETICION_MS = 10_000

export type Prueba =
  | { estado: 'inicial' }
  | { estado: 'esperando'; sinRed: boolean }
  | { estado: 'recibido'; senal: UltimaSenal; lectura: UltimaLectura | null }
  | { estado: 'rechazado'; rechazo: Rechazo }
  | { estado: 'agotado' }
  | { estado: 'error'; mensaje: string }

/**
 * Qué cambió respecto a lo que había al empezar. Las horas son todas del servidor: el reloj del
 * navegador no interviene.
 */
export function novedad(inicio: EstadoConexion, ahora: EstadoConexion): Prueba | null {
  const senal =
    ahora.lastSignal && ahora.lastSignal.receivedAt !== inicio.lastSignal?.receivedAt
      ? ahora.lastSignal
      : null
  const rechazo =
    ahora.lastRejection && ahora.lastRejection.at !== inicio.lastRejection?.at
      ? ahora.lastRejection
      : null
  if (senal && (!rechazo || Date.parse(senal.receivedAt) >= Date.parse(rechazo.at)))
    return { estado: 'recibido', senal, lectura: ahora.lastReading }
  return rechazo ? { estado: 'rechazado', rechazo } : null
}

/**
 * Consulta el estado del dispositivo cada 3 s durante 5 minutos. Con la pestaña oculta se detiene
 * y el tiempo no corre; al volver sigue donde quedó. Se cancela al desmontarse.
 */
export function usePruebaConexion(dispositivoId: string) {
  const cliente = useQueryClient()
  const [intento, setIntento] = useState(0)
  const [prueba, setPrueba] = useState<Prueba>({ estado: 'inicial' })

  useEffect(() => {
    if (intento === 0) return
    let inicio: EstadoConexion | null = null
    let restante = DURACION_MS
    let desde = 0
    let siguiente: ReturnType<typeof setTimeout> | undefined
    let fin: ReturnType<typeof setTimeout> | undefined
    let control: AbortController | null = null

    function detener() {
      clearTimeout(siguiente)
      clearTimeout(fin)
      control?.abort()
      control = null
    }

    function terminar(resultado: Prueba) {
      detener()
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
      setPrueba(resultado)
    }

    async function consultar() {
      const propio = new AbortController()
      control = propio
      const limite = setTimeout(() => propio.abort(), LIMITE_PETICION_MS)
      try {
        const estado = await obtenerConexion(dispositivoId, propio.signal)
        if (control !== propio) return
        const resultado = inicio && novedad(inicio, estado)
        inicio ??= estado
        if (resultado) {
          terminar(resultado)
          void cliente.invalidateQueries({ queryKey: CLAVE_GPS })
          return
        }
        setPrueba({ estado: 'esperando', sinRed: false })
      } catch (error) {
        // Detenida o reemplazada: este resultado ya no interesa.
        if (control !== propio) return
        if (!esFalloTransitorio(error)) {
          terminar({
            estado: 'error',
            mensaje: erroresDeFormulario(error).general ?? 'No se pudo comprobar la conexión.',
          })
          return
        }
        setPrueba({ estado: 'esperando', sinRed: true })
      } finally {
        clearTimeout(limite)
      }
      siguiente = setTimeout(() => void consultar(), INTERVALO_MS)
    }

    function reanudar() {
      desde = Date.now()
      fin = setTimeout(() => terminar({ estado: 'agotado' }), restante)
      void consultar()
    }

    function alCambiarVisibilidad() {
      if (document.visibilityState === 'hidden') {
        restante -= Date.now() - desde
        desde = Date.now()
        detener()
      } else if (!control) {
        reanudar()
      }
    }

    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    if (document.visibilityState !== 'hidden') reanudar()
    return () => {
      detener()
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
    }
  }, [intento, dispositivoId, cliente])

  function probar() {
    setPrueba({ estado: 'esperando', sinRed: false })
    setIntento((n) => n + 1)
  }

  return { prueba, probar }
}
