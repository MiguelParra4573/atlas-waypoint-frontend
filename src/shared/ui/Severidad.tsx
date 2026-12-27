import { etiquetaSeveridad, nivelSeveridad, tonoSeveridad } from './etiquetas'

/** Indicador de gravedad: tres barras y la palabra, para no depender solo del color. */
export function Severidad({ valor }: { valor: string }) {
  return (
    <span className={`a-sev lv${nivelSeveridad(valor)} is-${tonoSeveridad(valor)}`}>
      <span className="bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {etiquetaSeveridad(valor)}
    </span>
  )
}
