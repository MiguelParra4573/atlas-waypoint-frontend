import './primitivas.css'

interface Props {
  /** Página actual, desde 0. */
  pagina: number
  tamano: number
  total: number
  onCambio: (pagina: number) => void
}

/** Anterior / Siguiente para listados paginados en el servidor. No se pinta con una sola página. */
export function Paginador({ pagina, tamano, total, onCambio }: Props) {
  const paginas = Math.max(1, Math.ceil(total / tamano))
  if (paginas <= 1) return null
  return (
    <nav className="paginador" aria-label="Paginación">
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        disabled={pagina === 0}
        onClick={() => onCambio(pagina - 1)}
      >
        Anterior
      </button>
      <span className="paginador__texto">
        Página {pagina + 1} de {paginas}
      </span>
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        disabled={pagina + 1 >= paginas}
        onClick={() => onCambio(pagina + 1)}
      >
        Siguiente
      </button>
    </nav>
  )
}
