import { useState } from 'react'

type Locales = Record<string, string | null | undefined>

export interface ErroresEnLinea {
  /** Error a mostrar bajo el campo: el local solo tras el primer blur; el del backend, siempre. */
  error: (campo: string) => string | undefined
  /** Marca el campo como visitado (llamar en `onBlur`). */
  tocar: (campo: string) => void
  /** Hay algún error local, se haya visitado el campo o no: bloquea Guardar. */
  invalido: boolean
}

/**
 * Errores por campo mientras se escribe. `locales` son los resultados de los validadores;
 * `servidor` los errores 422 del backend (la fuente de verdad), que se muestran de inmediato.
 */
export function useErroresEnLinea(
  locales: Locales,
  servidor: Record<string, string> = {},
): ErroresEnLinea {
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set())
  return {
    error: (campo) => {
      const local = tocados.has(campo) ? locales[campo] : null
      return local || servidor[campo]
    },
    tocar: (campo) => setTocados((t) => (t.has(campo) ? t : new Set(t).add(campo))),
    invalido: Object.values(locales).some((m) => Boolean(m)),
  }
}
