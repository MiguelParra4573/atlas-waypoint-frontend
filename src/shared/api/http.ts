import { API_URL } from './config'
import { MENSAJE_SIN_CONEXION } from './mensajeSeguro'
import { ApiError, leerProblema, leerRetryAfter } from './problem'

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

let hooks: SessionHooks = sinSesion
let refrescoEnCurso: Promise<AccessTokenResponse> | null = null

export function configureHttp(nuevos: SessionHooks): void {
  hooks = nuevos
}

/**
 * Pide un access token nuevo con la cookie de refresh. Las llamadas concurrentes comparten una
 * sola petición: el refresh rota la cookie y un segundo intento con la cookie vieja la invalidaría.
 */
export function refreshAccessToken(): Promise<AccessTokenResponse> {
  refrescoEnCurso ??= apiFetch<AccessTokenResponse>('/auth/refresh', {
    method: 'POST',
    auth: false,
  }).finally(() => {
    refrescoEnCurso = null
  })
  return refrescoEnCurso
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
    // `fetch` rechaza con TypeError cuando no hay red. Una cancelación sigue igual.
    if (error instanceof TypeError) throw new Error(MENSAJE_SIN_CONEXION, { cause: error })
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
 * un único intento de refresh seguido de la repetición de la petición. Si el refresh falla se
 * cierra la sesión. Los errores salen como {@link ApiError}.
 */
export async function apiFetch<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  let respuesta = await enviar(path, init, hooks.getAccessToken())
  if (respuesta.status === 401 && init.auth !== false) {
    const nuevo = await refreshAccessToken().catch(() => null)
    if (nuevo) {
      hooks.onTokenRefreshed(nuevo)
      respuesta = await enviar(path, init, nuevo.accessToken)
    } else {
      hooks.onSessionExpired()
    }
  }
  if (respuesta.status === 403 && (await esCambioDeClaveRequerido(respuesta))) {
    hooks.onPasswordChangeRequired?.()
  }
  return leerCuerpo<T>(respuesta)
}

async function esCambioDeClaveRequerido(respuesta: Response): Promise<boolean> {
  const problema = await leerProblema(respuesta.clone())
  return problema?.code === 'PASSWORD_CHANGE_REQUIRED'
}
