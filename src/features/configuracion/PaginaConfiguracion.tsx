import type { ReactNode } from 'react'
import { useSeccionActual } from './seccionActual'

interface Props {
  /** Línea bajo el título, p. ej. "128 vehículos". */
  subtitulo?: ReactNode
  /** Botones de la esquina superior derecha (Nuevo vehículo, Exportar...). */
  acciones?: ReactNode
  children?: ReactNode
}

/** Marco común de las pantallas de Configuración: migas de pan "Configuración / Grupo / Sección". */
export function PaginaConfiguracion({ subtitulo, acciones, children }: Props) {
  const { grupo, tono, etiqueta } = useSeccionActual()
  return (
    <section className="cfgpag">
      <header className="cfgpag__cab">
        <div>
          <nav aria-label="Migas de pan" className="cfgpag__migas">
            Configuración /{' '}
            <span className="cfgpag__grupo" data-tono={tono}>
              {grupo}
            </span>{' '}
            / {etiqueta}
          </nav>
          <h1 className="a-h1 cfgpag__titulo">{etiqueta}</h1>
          {subtitulo && <p className="cfgpag__subtitulo">{subtitulo}</p>}
        </div>
        {acciones && <div className="cfgpag__acciones">{acciones}</div>}
      </header>
      {children}
    </section>
  )
}
