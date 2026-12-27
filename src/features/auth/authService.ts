import {
  apiFetchConTurno,
  configureHttp,
  refreshAccessToken,
  type AccessTokenResponse,
} from '../../shared/api/http'
import { esApiError } from '../../shared/api/problem'
import { useSessionStore } from './sessionStore'

// Conecta el cliente HTTP con el store de sesión. Se importa desde main.tsx y desde los tests.
configureHttp({
  getAccessToken: () => useSessionStore.getState().accessToken,
  onTokenRefreshed: (respuesta) =>
    useSessionStore.getState().setAccessToken(respuesta.accessToken, respuesta.mustChangePassword),
  onSessionExpired: () => useSessionStore.getState().clear(),
  onPasswordChangeRequired: () => useSessionStore.getState().exigirCambioDeClave(),
})

export async function login(email: string, password: string): Promise<void> {
  const respuesta = await apiFetchConTurno<AccessTokenResponse>('/auth/login', {
    method: 'POST',
    json: { email, password },
    auth: false,
  })
  useSessionStore.getState().setAccessToken(respuesta.accessToken, respuesta.mustChangePassword)
}

/**
 * Cambia la contraseña. El backend revoca todas las sesiones (204), así que se limpia la local:
 * hay que volver a iniciar sesión con la nueva.
 */
export async function cambiarContrasena(currentPassword: string, newPassword: string) {
  await apiFetchConTurno<void>('/auth/password', {
    method: 'POST',
    json: { currentPassword, newPassword },
  })
  useSessionStore.getState().clear()
}

/** Cierra la sesión en el backend (borra la cookie) y siempre la limpia en local. */
export async function logout(): Promise<void> {
  try {
    await apiFetchConTurno<void>('/auth/logout', { method: 'POST' })
  } catch {
    // Sin red o con la sesión ya vencida igual se cierra en local.
  } finally {
    useSessionStore.getState().clear()
  }
}

let restauracion: Promise<void> | null = null

/**
 * Al arrancar: intenta el refresh, porque la cookie puede seguir viva. Idempotente: StrictMode
 * monta dos veces y un segundo refresh con la cookie ya rotada invalidaría la sesión.
 */
export function restoreSession(): Promise<void> {
  restauracion ??= refreshAccessToken().then(
    (respuesta) =>
      useSessionStore
        .getState()
        .setAccessToken(respuesta.accessToken, respuesta.mustChangePassword),
    () => useSessionStore.getState().clear(),
  )
  return restauracion
}

/** Solo para tests: olvida la restauración ya hecha. */
export function reiniciarRestauracion(): void {
  restauracion = null
}

export function mensajeDeLogin(error: unknown): string {
  if (esApiError(error)) {
    if (error.status === 401) return 'Correo o contraseña incorrectos.'
    if (error.status === 422) return 'Revisa el correo y la contraseña.'
    if (error.status === 429) return mensajeDeEspera(error.retryAfterS)
  }
  return 'No se pudo iniciar sesión. Intenta de nuevo.'
}

export function mensajeDeEspera(segundos: number | null): string {
  return segundos === null
    ? 'Demasiados intentos. Espera un momento.'
    : `Demasiados intentos. Prueba de nuevo en ${segundos} s`
}
