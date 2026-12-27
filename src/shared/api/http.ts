import { API_URL } from './config'
import { cierresDeSesion, enTurno, enTurnoSiSigueAbierta, SesionCerrada } from './entrePestanas'
import { MENSAJE_SIN_CONEXION } from './mensajeSeguro'
import { ApiError, esFalloTransitorio, leerProblema, leerRetryAfter } from './problem'

/** Respuesta de `POST /auth/login` y `POST /auth/refresh`. */
export interface AccessTokenResponse {
  accessToken: string
  expiresAt: string
  mustChangePassword?: boolean
}

/**
 * Lo que el cliente necesita de la sesión. Lo inyecta `features/auth`: así `shared/api` no
 * depende de ningún feature y el token vive en un único sitio (el store de sesión, en memoria).
 */
export interface SessionHooks {
  getAccessToken: () => string | null
  onTokenRefreshed: (respuesta: AccessTokenResponse) => void
  onSessionExpired: () => void
  /** El backend exige cambiar la contraseña antes de seguir (403 PASSWORD_CHANGE_REQUIRED). */
  onPasswordChangeRequired?: () => void
}

export interface ApiRequestInit extends Omit<RequestInit, 'body' | 'credentials'> {
  /** Cuerpo que se serializa como JSON. */
  json?: unknown
  /** `false` para rutas públicas (login, refresh): sin Bearer y sin reintento tras 401. */
  auth?: boolean
}

const sinSesion: SessionHooks = {
  getAccessToken: () => null,
  onTokenRefreshed: () => undefined,
  onSessionExpired: () => undefined,
}

/** Tope de cada petición hecha con el turno de sesión tomado: una colgada no puede retenerlo. */
const LIMITE_MS = 15_000

let hooks: SessionHooks = sinSesion
let refrescoEnCurso: { cierres: number; promesa: Promise<AccessTokenResponse> } | null = null

export function configureHttp(nuevos: SessionHooks): void {
  hooks = nuevos
}

export async function conLimite<T>(tarea: (senal: AbortSignal) => Promise<T>): Promise<T> {
  const control = new AbortController()
  const reloj = setTimeout(
    () => control.abort(new DOMException('El servidor tardó demasiado.', 'TimeoutError')),
    LIMITE_MS,
  )
  try {
    return await tarea(control.signal)
  } finally {
    clearTimeout(reloj)
  }
}

/** La petición de refresh en sí. Solo se llama con el turno de sesión ya tomado. */
function pedirRefresco(): Promise<AccessTokenResponse> {
  return conLimite((signal) =>
    pedir<AccessTokenResponse>(
      '/auth/refresh',
      { method: 'POST', auth: false, signal },
      pedirRefresco,
    ),
  )
}

/**
 * Pide un access token nuevo con la cookie de refresh, que el backend rota en cada uso: presentar
 * dos veces la misma revoca la sesión. Las llamadas de una pestaña comparten una sola petición, y
 * las de distintas pestañas salen de una en una, cada una ya con la cookie que dejó la anterior.
 * Si la sesión se cierra entretanto falla con {@link SesionCerrada}. Toda renovación pasa por aquí.
 */
export function refreshAccessToken(): Promise<AccessTokenResponse> {
  const cierres = cierresDeSesion()
  // Una petición anterior a un cierre no se comparte con quien pregunta después.
  if (refrescoEnCurso?.cierres === cierres) return refrescoEnCurso.promesa
  const promesa = enTurnoSiSigueAbierta(pedirRefresco).finally(() => {
    if (refrescoEnCurso?.promesa === promesa) refrescoEnCurso = null
  })
  refrescoEnCurso = { cierres, promesa }
  return promesa
}

/**
 * {@link apiFetch} para las peticiones que escriben la cookie de sesión (login, logout y cambio de
 * contraseña): esperan el mismo turno que las renovaciones.
 */
export function apiFetchConTurno<T>(path: string, init: ApiRequestInit): Promise<T> {
  // Con el turno ya tomado, un 401 renueva sin volver a pedirlo: se quedaría esperándose a sí mismo.
  return enTurno(() => conLimite((signal) => pedir<T>(path, { ...init, signal }, pedirRefresco)))
}

async function enviar(
  path: string,
  { json, auth = true, headers, ...resto }: ApiRequestInit,
  token: string | null,
): Promise<Response> {
  const cabeceras = new Headers(headers)
  cabeceras.set('Accept', 'application/json, application/problem+json')
  if (json !== undefined) cabeceras.set('Content-Type', 'application/json')
  if (auth && token) cabeceras.set('Authorization', `Bearer ${token}`)
  try {
    return await fetch(`${API_URL}${path}`, {
      ...resto,
      headers: cabeceras,
      credentials: 'include',
      ...(json !== undefined && { body: JSON.stringify(json) }),
    })
  } catch (error) {
    // `fetch` rechaza con TypeError cuando no hay red. Se conserva el tipo: así `esFalloTransitorio`
    // lo reconoce y no cierra la sesión. Una cancelación sigue igual.
    if (error instanceof TypeError) throw new TypeError(MENSAJE_SIN_CONEXION, { cause: error })
    throw error
  }
}

async function leerCuerpo<T>(respuesta: Response): Promise<T> {
  if (!respuesta.ok)
    throw new ApiError(
      respuesta.status,
      await leerProblema(respuesta),
      leerRetryAfter(respuesta.headers),
    )
  if (respuesta.status === 204 || respuesta.headers.get('Content-Length') === '0') {
    return undefined as T
  }
  const texto = await respuesta.text()
  return (texto ? JSON.parse(texto) : undefined) as T
}

/**
 * `fetch` contra el backend: Bearer con el token en memoria, cookies incluidas y, ante un 401,
 * un único intento de refresh seguido de la repetición de la petición. Si el backend rechaza el
 * refresh se cierra la sesión; si el fallo es pasajero la sesión se conserva y sale ese error. Las
 * respuestas de error salen como {@link ApiError}.
 */
export function apiFetch<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  return pedir<T>(path, init, refreshAccessToken)
}

async function pedir<T>(
  path: string,
  init: ApiRequestInit,
  renovar: () => Promise<AccessTokenResponse>,
): Promise<T> {
  const cierres = cierresDeSesion()
  let respuesta = await enviar(path, init, hooks.getAccessToken())
  // Si la sesión se cerró mientras la petición iba en camino, no hay nada que renovar.
  if (
    respuesta.status === 401 &&
    init.auth !== false &&
    cierres === cierresDeSesion() &&
    // Con la contraseña temporal vencida renovar no sirve y ocultaría el motivo.
    !(await tieneCodigo(respuesta, 'TEMPORARY_PASSWORD_EXPIRED'))
  ) {
    const nuevo = await renovar().catch((error: unknown) => {
      if (esFalloTransitorio(error)) throw error
      if (!(error instanceof SesionCerrada)) hooks.onSessionExpired()
      return null
    })
    if (nuevo) {
      hooks.onTokenRefreshed(nuevo)
      respuesta = await enviar(path, init, nuevo.accessToken)
    }
  }
  if (respuesta.status === 403 && (await tieneCodigo(respuesta, 'PASSWORD_CHANGE_REQUIRED'))) {
    hooks.onPasswordChangeRequired?.()
  }
  return leerCuerpo<T>(respuesta)
}

async function tieneCodigo(respuesta: Response, codigo: string): Promise<boolean> {
  const problema = await leerProblema(respuesta.clone())
  return problema?.code === codigo
}
