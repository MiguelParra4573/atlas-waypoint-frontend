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

/** Marco común de las pantallas de Configuración: migas de pan "Configuración > Grupo > Sección". */
export function PaginaConfiguracion({ subtitulo, acciones, children }: Props) {
  const { grupo, etiqueta } = useSeccionActual()
  return (
    <section className="cfgpag">
      <CabeceraPagina
        className="cfgpag__cab"
        sobretitulo={
          <nav aria-label="Migas de pan">
            <ol className="cfgpag__migas">
              <li>Configuración</li>
              <li>{grupo}</li>
              <li aria-current="page">{etiqueta}</li>
            </ol>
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
