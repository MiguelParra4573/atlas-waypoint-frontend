import './primitivas.css'

interface Props {
  /** Página actual, desde 0. */
  pagina: number
  tamano: number
  total: number
  onCambio: (pagina: number) => void
}

/** Anterior / Siguiente con el rango visible ("1–50 de 120"). */
export function Paginador({ pagina, tamano, total, onCambio }: Props) {
  const desde = total === 0 ? 0 : pagina * tamano + 1
  const hasta = Math.min((pagina + 1) * tamano, total)
  return (
    <nav
      aria-label="Paginación"
      style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}
    >
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        disabled={pagina === 0}
        onClick={() => onCambio(pagina - 1)}
      >
        Anterior
      </button>
      <span>
        {desde}–{hasta} de {total}
      </span>
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        disabled={hasta >= total}
        onClick={() => onCambio(pagina + 1)}
      >
        Siguiente
      </button>
    </nav>
  )
}
