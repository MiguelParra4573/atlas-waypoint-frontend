import { esTextoTecnico, mensajeSeguro } from './mensajeSeguro'

/** Cuerpo `application/problem+json` (RFC 7807) que devuelve el backend. */
export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  /** Campo de la petición que causó el error, cuando el backend lo informa. */
  field?: string
  [extension: string]: unknown
}

/** Aplica la misma defensa a `detail` y a los mensajes por campo, sin tocar lo demás. */
function sinTextoTecnico(problema: ProblemDetail, estado: number): ProblemDetail {
  const limpio = { ...problema }
  if (limpio.detail !== undefined) limpio.detail = mensajeSeguro(limpio.detail, estado)
  if (Array.isArray(limpio.errors)) {
    limpio.errors = limpio.errors.map((e: unknown) =>
      esObjeto(e) && typeof e.message === 'string' && esTextoTecnico(e.message)
        ? { ...e, message: 'Revisa este valor' }
        : e,
    )
  }
  return limpio
}

/** Error de una respuesta HTTP no exitosa, con el ProblemDetail si el cuerpo lo traía. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetail | null
  /** Segundos de la cabecera `Retry-After` (429), si venía. */
  readonly retryAfterS: number | null

  constructor(status: number, problem: ProblemDetail | null, retryAfterS: number | null = null) {
    // `title` no se usa: es el nombre en inglés del código HTTP.
    super(mensajeSeguro(problem?.detail, status))
    this.name = 'ApiError'
    this.status = status
    this.problem = problem && sinTextoTecnico(problem, status)
    this.retryAfterS = retryAfterS
  }
}

/** Segundos de `Retry-After` (formato numérico); `null` si falta o no es válido. */
export function leerRetryAfter(cabeceras: Headers): number | null {
  const n = Number(cabeceras.get('Retry-After'))
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : null
}

export function esApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Lee el cuerpo de una respuesta de error; devuelve `null` si no es JSON. */
export async function leerProblema(respuesta: Response): Promise<ProblemDetail | null> {
  try {
    const cuerpo: unknown = await respuesta.json()
    return esObjeto(cuerpo) ? (cuerpo as ProblemDetail) : null
  } catch {
    return null
  }
}

/**
 * Red caída, tiempo agotado o servidor con problemas: el fallo no dice nada sobre si la sesión
 * sigue viva, así que no es motivo para cerrarla.
 */
export function esFalloTransitorio(error: unknown): boolean {
  if (esApiError(error)) return error.status >= 500 || error.status === 429
  if (error instanceof DOMException) return ['TimeoutError', 'AbortError'].includes(error.name)
  return error instanceof TypeError
}
