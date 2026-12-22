import './primitivas.css'

export interface OpcionFiltro<V extends string> {
  valor: V
  etiqueta: string
  /** Cantidad de registros de la opción, si se conoce. */
  conteo?: number
}

interface Props<V extends string> {
  /** Nombre accesible del grupo, p. ej. "Filtrar por estado". */
  etiqueta: string
  opciones: OpcionFiltro<V>[]
  valor: V
  onCambio: (valor: V) => void
}

/** Filtro de una sola opción activa (Todos / Activos / …) con conteos opcionales. */
export function FilterChips<V extends string>({ etiqueta, opciones, valor, onCambio }: Props<V>) {
  return (
    <div role="group" aria-label={etiqueta} className="chips">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          className="a-chip"
          aria-pressed={o.valor === valor}
          onClick={() => onCambio(o.valor)}
        >
          {o.etiqueta} {o.conteo !== undefined && <span className="n">{o.conteo}</span>}
        </button>
      ))}
    </div>
  )
}
