import { vi } from 'vitest'
import { jwtDePrueba, respuestaJson } from '../testing'

/**
 * Un navegador de mentira para probar varias pestañas: un solo tarro de cookies, un solo gestor de
 * turnos (`navigator.locks`), un solo `BroadcastChannel` y un backend que rota el refresh y revoca
 * la sesión si le llega uno ya usado, como `AuthService.refrescarSesion`.
 */

interface Fila {
  familia: number
  usuario: string
  usado: boolean
}

export function crearServidor() {
  const filas = new Map<string, Fila>()
  const revocadas = new Set<number>()
  const caducados = new Set<string>()
  const retenidas = new Map<string, Promise<void>>()
  let cookie: string | null = null
  let serie = 0

  function emitir(familia: number, usuario: string): Response {
    cookie = `r${++serie}`
    filas.set(cookie, { familia, usuario, usado: false })
    const accessToken = `${jwtDePrueba(['VER_OPERACION'], 'ADMIN', usuario)}${++serie}`
    return respuestaJson({ accessToken, expiresAt: 'x' })
  }

  const rechazo = () => respuestaJson({ detail: 'sin sesión' }, 401)

  function responder(ruta: string, enviada: string | null, init: RequestInit): Response {
    const fila = enviada === null ? undefined : filas.get(enviada)
    const bearer = new Headers(init.headers).get('Authorization')?.replace('Bearer ', '')
    const autorizado = bearer !== undefined && !caducados.has(bearer)

    if (ruta === '/auth/login') {
      const { email } = JSON.parse(String(init.body)) as { email: string }
      return emitir(++serie, email)
    }
    if (ruta === '/auth/refresh') {
      if (!fila) return rechazo()
      if (fila.usado || revocadas.has(fila.familia)) {
        revocadas.add(fila.familia)
        return rechazo()
      }
      fila.usado = true
      return emitir(fila.familia, fila.usuario)
    }
    if (!autorizado) return rechazo()
    if (ruta === '/auth/logout' || ruta === '/auth/password') {
      if (fila) revocadas.add(fila.familia)
      cookie = null
      return new Response(null, { status: 204 })
    }
    return respuestaJson({ ok: true })
  }

  const servidor = {
    /** Rutas pedidas, en orden de salida. */
    peticiones: [] as string[],
    /** Máximo de renovaciones que llegaron a estar en vuelo a la vez. */
    refrescosSimultaneos: 0,
    caida: new Set<string>(),
    enVuelo: 0,

    fetch: vi.fn<typeof fetch>(async (entrada, init = {}): Promise<Response> => {
      const ruta = new URL(String(entrada)).pathname
      // La cookie viaja la que hubiera al salir la petición, no la que haya al responder.
      const enviada = cookie
      servidor.peticiones.push(ruta)
      const esRefresco = ruta === '/auth/refresh'
      if (esRefresco) {
        servidor.enVuelo += 1
        servidor.refrescosSimultaneos = Math.max(servidor.refrescosSimultaneos, servidor.enVuelo)
      }
      try {
        const freno = retenidas.get(ruta)
        retenidas.delete(ruta)
        await Promise.race([
          freno ?? new Promise((listo) => setTimeout(listo, 1)),
          new Promise((_, fallar) => {
            const senal = init.signal
            senal?.addEventListener('abort', () => fallar(senal.reason as Error))
          }),
        ])
        if (servidor.caida.has(ruta)) throw new TypeError('Failed to fetch')
        return responder(ruta, enviada, init)
      } finally {
        if (esRefresco) servidor.enVuelo -= 1
      }
    }),

    /** Deja sin responder la próxima petición a `ruta` hasta llamar a la función devuelta. */
    retener(ruta: string): () => void {
      let soltar = () => {}
      retenidas.set(ruta, new Promise<void>((listo) => (soltar = listo)))
      return soltar
    },
    /** Sesión ya iniciada: la cookie que encuentran las pestañas al abrirse. */
    abrirSesion(usuario = '7') {
      emitir(++serie, usuario)
    },
    caducar(token: string | null) {
      if (token) caducados.add(token)
    },
    hayCookie: () => cookie !== null,
    /** `true` si la cookie actual todavía serviría para renovar. */
    sesionViva(): boolean {
      const fila = cookie === null ? undefined : filas.get(cookie)
      return fila !== undefined && !fila.usado && !revocadas.has(fila.familia)
    },
    revocaciones: () => revocadas.size,
    revocarTodo() {
      for (const fila of filas.values()) revocadas.add(fila.familia)
    },
  }
  return servidor
}

/** `navigator.locks` exclusivo y en orden de llegada, con cancelación de la espera. */
export function crearTurnos() {
  let cola: Promise<unknown> = Promise.resolve()
  return {
    request<T>(
      _nombre: string,
      opciones: { signal?: AbortSignal },
      tarea: () => Promise<T>,
    ): Promise<T> {
      let cancelada = false
      const anterior = cola
      const resultado = new Promise<T>((resolver, rechazar) => {
        const cancelar = () => {
          cancelada = true
          rechazar(new DOMException('cancelada', 'AbortError'))
        }
        opciones.signal?.addEventListener('abort', cancelar)
        void anterior.then(() => {
          if (cancelada) return
          opciones.signal?.removeEventListener('abort', cancelar)
          tarea().then(resolver, rechazar)
        })
      })
      cola = Promise.allSettled([anterior, resultado])
      return resultado
    },
  }
}

export function crearCanales() {
  const abiertos = new Set<Canal>()
  const mensajes: unknown[] = []
  class Canal {
    onmessage: ((evento: { data: unknown }) => void) | null = null
    readonly nombre: string
    constructor(nombre: string) {
      this.nombre = nombre
      abiertos.add(this)
    }
    postMessage(data: unknown) {
      mensajes.push(data)
      for (const otro of abiertos) {
        if (otro !== this && otro.nombre === this.nombre) {
          setTimeout(() => otro.onmessage?.({ data }), 0)
        }
      }
    }
    close() {
      abiertos.delete(this)
    }
  }
  return { Canal, mensajes }
}

/** Carga la app como en una pestaña nueva: módulos propios, o sea su propio estado en memoria. */
export async function abrirPestana() {
  vi.resetModules()
  const auth = await import('../authService')
  const http = await import('../../../shared/api/http')
  const { useSessionStore } = await import('../sessionStore')
  return {
    ...auth,
    ...http,
    sesion: () => useSessionStore.getState(),
  }
}

export type Pestana = Awaited<ReturnType<typeof abrirPestana>>
