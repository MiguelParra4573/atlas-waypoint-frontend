import type { ReactNode } from 'react'
import { CabeceraPagina } from '../../shared/ui/CabeceraPagina'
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
      <CabeceraPagina
        className="cfgpag__cab"
        sobretitulo={
          <nav aria-label="Migas de pan" className="cfgpag__migas">
            Configuración /{' '}
            <span className="cfgpag__grupo" data-tono={tono}>
              {grupo}
            </span>{' '}
            / {etiqueta}
          </nav>
        }
        titulo={etiqueta}
        claseTitulo="a-h1 cfgpag__titulo"
        detalle={subtitulo}
        acciones={acciones}
      />
      {children}
    </section>
  )
}
