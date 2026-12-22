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

/** Error de una respuesta HTTP no exitosa, con el ProblemDetail si el cuerpo lo traía. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetail | null

  constructor(status: number, problem: ProblemDetail | null) {
    super(problem?.detail ?? problem?.title ?? `Error HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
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
