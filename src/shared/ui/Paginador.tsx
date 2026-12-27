import './primitivas.css'
import { Boton } from './Boton'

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
      <Boton
        icono="volver"
        tamano="sm"
        disabled={pagina === 0}
        onClick={() => onCambio(pagina - 1)}
      >
        Anterior
      </Boton>
      <span className="paginador__texto">
        Página {pagina + 1} de {paginas}
      </span>
      <Boton
        icono="siguiente"
        tamano="sm"
        disabled={pagina + 1 >= paginas}
        onClick={() => onCambio(pagina + 1)}
      >
        Siguiente
      </Boton>
    </nav>
  )
}
