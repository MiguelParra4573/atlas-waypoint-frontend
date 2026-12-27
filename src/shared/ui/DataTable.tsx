import type { KeyboardEvent, ReactNode } from 'react'
import './primitivas.css'
import { useFilasNuevas } from './useFilasNuevas'

export interface Columna<T> {
  id: string
  encabezado: string
  celda: (fila: T) => ReactNode
  /** Ancho CSS de la columna (`120px`, `2fr`...); sin él reparte el espacio sobrante. */
  ancho?: string
  alinear?: 'izquierda' | 'derecha'
  /** El dato no se parte en dos líneas (placas y otros códigos cortos). */
  sinCorte?: boolean
}

interface Props<T> {
  /** Nombre accesible de la tabla, p. ej. "Conductores". */
  etiqueta: string
  columnas: Columna<T>[]
  filas: T[]
  clave: (fila: T) => string
  /** Clave de la fila resaltada. */
  seleccionada?: string | null
  /** Si se pasa, las filas se vuelven seleccionables con clic, Enter o Espacio. */
  onSeleccionar?: (fila: T) => void
  cargando?: boolean
  /** Contenido del estado vacío; por defecto "Sin resultados". */
  vacio?: ReactNode
}

/** Tabla declarativa: las columnas describen cómo pintar cada fila. */
export function DataTable<T>({
  etiqueta,
  columnas,
  filas,
  clave,
  seleccionada,
  onSeleccionar,
  cargando = false,
  vacio = 'Sin resultados',
}: Props<T>) {
  const nuevas = useFilasNuevas(cargando ? null : filas.map(clave))

  function alTeclear(e: KeyboardEvent<HTMLTableRowElement>, fila: T) {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSeleccionar?.(fila)
    }
  }

  return (
    <div className="tabla">
      <table aria-label={etiqueta} aria-busy={cargando}>
        <thead>
          <tr>
            {columnas.map((c) => (
              <th key={c.id} scope="col" className={claseCelda(c)} style={estiloAncho(c)}>
                {c.encabezado}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cargando ? (
            <tr>
              <td colSpan={columnas.length} className="tabla__estado" role="status">
                Cargando…
              </td>
            </tr>
          ) : filas.length === 0 ? (
            <tr>
              <td colSpan={columnas.length} className="tabla__estado">
                {vacio}
              </td>
            </tr>
          ) : (
            filas.map((fila) => {
              const k = clave(fila)
              return (
                <tr
                  key={k}
                  className={[
                    'tabla__fila',
                    onSeleccionar && 'tabla__fila--selecc',
                    nuevas.has(k) && 'fila-nueva',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-current={k === seleccionada ? 'true' : undefined}
                  tabIndex={onSeleccionar ? 0 : undefined}
                  onClick={onSeleccionar && (() => onSeleccionar(fila))}
                  onKeyDown={onSeleccionar && ((e) => alTeclear(e, fila))}
                >
                  {columnas.map((c) => (
                    <td key={c.id} className={claseCelda(c)}>
                      {c.celda(fila)}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

function claseCelda<T>(c: Columna<T>): string | undefined {
  const clases = [c.alinear === 'derecha' && 'tabla__der', c.sinCorte && 'tabla__sin-corte']
  return clases.filter(Boolean).join(' ') || undefined
}

function estiloAncho<T>(c: Columna<T>) {
  return c.ancho ? { width: c.ancho } : undefined
}
