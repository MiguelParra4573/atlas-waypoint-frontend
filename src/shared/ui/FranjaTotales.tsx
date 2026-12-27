import { codigosDe, entradaDe, type NombreCatalogo } from './catalogo'
import { Cifra } from './Cifra'
import './franjaTotales.css'

interface Props {
  /** Nombre accesible del grupo, p. ej. "Vehículos por estado". */
  etiqueta: string
  catalogo: NombreCatalogo
  /** Total por código; `undefined` mientras no se sabe. Un código que falta vale cero. */
  totales: Readonly<Record<string, number>> | undefined
  /** El estado por el que se está filtrando. */
  seleccionado?: string | null | undefined
  /** Si se pasa, cada total es un atajo que fija ese filtro; `null` lo quita. */
  alElegir?: ((codigo: string | null) => void) | undefined
}

/**
 * Un total por cada estado del catálogo, siempre a la vista. Informa; para filtrar por varias cosas
 * está la barra de filtros. Si hay más estados de los que caben, pasan a otra fila.
 */
export function FranjaTotales({ etiqueta, catalogo, totales, seleccionado, alElegir }: Props) {
  const conocidos = codigosDe(catalogo)
  // Lo que el servidor cuente y el catálogo no conozca también se ve.
  const nuevos = Object.keys(totales ?? {}).filter((c) => !conocidos.includes(c))

  return (
    <ul className="totales" aria-label={etiqueta}>
      {[...conocidos, ...nuevos].map((codigo) => {
        const { etiqueta: nombre, tono, icono } = entradaDe(catalogo, codigo)
        const elegido = codigo === seleccionado
        const contenido = (
          <>
            <span className="totales__nombre">
              <span className={`i ${icono}`} aria-hidden="true" />
              {nombre}
            </span>{' '}
            <Cifra className="totales__cifra num" valor={totales ? (totales[codigo] ?? 0) : '—'} />
          </>
        )
        return (
          <li key={codigo}>
            {alElegir ? (
              <button
                type="button"
                className={`totales__total is-${tono}`}
                aria-pressed={elegido}
                onClick={() => alElegir(elegido ? null : codigo)}
              >
                {contenido}
              </button>
            ) : (
              <div className={`totales__total is-${tono}`}>{contenido}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
