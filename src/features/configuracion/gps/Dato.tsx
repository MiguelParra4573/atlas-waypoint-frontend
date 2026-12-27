interface Props {
  etiqueta: string
  valor: string
  onCopiar: (etiqueta: string, texto: string) => void
  /** Cómo se nombra en el botón; por defecto la etiqueta en minúsculas. */
  nombre?: string
}

/** Un valor para escribir en el equipo, con su botón de copiar. */
export function Dato({ etiqueta, valor, onCopiar, nombre = etiqueta.toLowerCase() }: Props) {
  return (
    <div className="gps__dato">
      <span>{etiqueta}</span>
      <code className="gps__valor">{valor}</code>
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        onClick={() => onCopiar(etiqueta, valor)}
      >
        Copiar {nombre}
      </button>
    </div>
  )
}
