import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** Búsqueda en el servidor. `signal` se cancela cuando la respuesta ya no interesa. */
export type Buscar<O> = (texto: string, signal: AbortSignal) => Promise<readonly O[]>

/** Cuánto esperar sin teclas antes de pedir. */
export const ESPERA_BUSQUEDA_MS = 250

interface Respuesta<O> {
  clave: string
  opciones: readonly O[]
  fallo: boolean
  /** Con qué falló, para quien sepa decirlo mejor. */
  error?: unknown
}

/**
 * Pide lo que corresponde a `consulta` (`null`: no hay nada que pedir), con espera, cancelando la
 * petición anterior y descartando lo que llegue tarde. Mientras llega lo nuevo devuelve lo último.
 */
export function useBusqueda<O>(buscar: Buscar<O> | undefined, consulta: string | null) {
  const funcion = useRef(buscar)
  // Quien la usa suele pasarla escrita en el sitio: que cambie no debe repetir la petición.
  useLayoutEffect(() => {
    funcion.current = buscar
  })
  const [intento, setIntento] = useState(0)
  const [respuesta, setRespuesta] = useState<Respuesta<O> | null>(null)
  // Al cerrar o borrar se olvida lo anterior: no debe asomar en la búsqueda siguiente.
  if (consulta === null && respuesta) setRespuesta(null)

  useEffect(() => {
    if (consulta === null) return
    const clave = `${intento}:${consulta}`
    const control = new AbortController()
    function recibir(opciones: readonly O[], fallo: boolean, error?: unknown) {
      // No todas las funciones atienden la señal: lo tardío se descarta aquí.
      if (!control.signal.aborted) setRespuesta({ clave, opciones, fallo, error })
    }
    const reloj = setTimeout(() => {
      funcion.current?.(consulta, control.signal).then(
        (opciones) => recibir(opciones, false),
        (error: unknown) => recibir([], true, error),
      )
    }, ESPERA_BUSQUEDA_MS)
    return () => {
      clearTimeout(reloj)
      control.abort()
    }
  }, [consulta, intento])

  const alDia = respuesta !== null && respuesta.clave === `${intento}:${consulta}`
  return {
    opciones: consulta === null ? [] : (respuesta?.opciones ?? []),
    cargando: consulta !== null && !alDia,
    fallo: alDia && respuesta.fallo,
    error: alDia ? respuesta.error : undefined,
    reintentar: () => setIntento((n) => n + 1),
  }
}
