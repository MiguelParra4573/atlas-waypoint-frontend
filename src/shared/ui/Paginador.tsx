import { Boton } from './Boton'
import { elegirFilasPorPagina, TAMANOS, useFilasPorPagina } from './filasPorPagina'
import './primitivas.css'

interface Props {
  /** Página actual, desde 0. */
  pagina: number
  total: number
  onCambio: (pagina: number) => void
}

/** Rango, saltos de página y filas por página. Sin filas no se pinta. */
export function Paginador({ pagina, total, onCambio }: Props) {
  const tamano = useFilasPorPagina()
  if (total <= 0) return null
  const ultima = Math.ceil(total / tamano) - 1
  const enPrimera = pagina <= 0
  const enUltima = pagina >= ultima
  const ir = (destino: number) => {
    if (destino !== pagina && destino >= 0 && destino <= ultima) onCambio(destino)
  }
  return (
    <nav className="paginador" aria-label="Paginación">
      <span className="paginador__texto" aria-live="polite" aria-atomic="true">
        {pagina * tamano + 1}–{Math.min((pagina + 1) * tamano, total)} de {total}
      </span>
      <div className="paginador__botones">
        <Boton
          icono="primera"
          aria-label="Primera página"
          aria-disabled={enPrimera}
          onClick={() => ir(0)}
        />
        <Boton icono="volver" aria-disabled={enPrimera} onClick={() => ir(pagina - 1)}>
          Anterior
        </Boton>
        <Boton icono="siguiente" aria-disabled={enUltima} onClick={() => ir(pagina + 1)}>
          Siguiente
        </Boton>
        <Boton
          icono="ultima"
          aria-label="Última página"
          aria-disabled={enUltima}
          onClick={() => ir(ultima)}
        />
      </div>
      <label className="paginador__tamano">
        Filas por página
        <select
          className="a-input a-select"
          value={tamano}
          onChange={(e) => elegirFilasPorPagina(Number(e.target.value))}
        >
          {TAMANOS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
    </nav>
  )
}
