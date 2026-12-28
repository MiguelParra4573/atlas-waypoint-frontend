import type { ReactNode } from 'react'
import { Boton } from './Boton'
import './filtros.css'

interface Props {
  /** Hay filtros puestos: no es que no haya datos, es que ninguno coincide. */
  filtrado: boolean
  alLimpiar: () => void
  /** P. ej. "Ninguna alerta coincide con los filtros". */
  sinCoincidencias: string
  /** Lo que se dice cuando no hay datos y no hay filtros. */
  children: ReactNode
}

export function SinResultados({ filtrado, alLimpiar, sinCoincidencias, children }: Props) {
  return (
    <div className="sinres a-card" role="status">
      {filtrado ? (
        <>
          <p className="a-h2">{sinCoincidencias}</p>
          <Boton
            icono="limpiar"
            tamano="alto"
            onClick={() => {
              // El botón desaparece: antes, el foco pasa a la barra de filtros.
              document.querySelector<HTMLElement>('[role="search"]')?.focus()
              alLimpiar()
            }}
          >
            Limpiar filtros
          </Boton>
        </>
      ) : (
        children
      )}
    </div>
  )
}
