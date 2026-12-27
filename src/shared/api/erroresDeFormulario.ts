import { esApiError } from './problem'

export interface ErroresDeFormulario {
  /** Mensaje por nombre de campo de la petición (`field` del backend). */
  campos: Record<string, string>
  /** Mensaje que no pertenece a ningún campo; `null` si todo se pudo asignar a uno. */
  general: string | null
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/**
 * Traduce el ProblemDetail de un error de validación a errores por campo. El backend usa dos
 * formas: `{ field, detail }` (regla de negocio, 422) y `{ errors: [{ field, message }] }`
 * (validación del cuerpo, 422). Lo que no trae campo queda en `general`.
 */
export function erroresDeFormulario(error: unknown): ErroresDeFormulario {
  const campos: Record<string, string> = {}
  if (!esApiError(error)) {
    return {
      campos,
      general: error instanceof Error ? error.message : 'No pudimos guardar. Inténtalo de nuevo.',
    }
  }
  const problema = error.problem
  const lista = problema?.errors
  if (Array.isArray(lista)) {
    for (const item of lista) {
      if (esObjeto(item) && typeof item.field === 'string') {
        campos[item.field] ??= typeof item.message === 'string' ? item.message : 'Revisa este valor'
      }
    }
  }
  if (typeof problema?.field === 'string') {
    campos[problema.field] ??= error.message
    return { campos, general: null }
  }
  const huboCampos = Object.keys(campos).length > 0
  return { campos, general: huboCampos ? null : error.message }
}
