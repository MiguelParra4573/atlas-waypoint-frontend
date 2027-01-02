import { useEffect, useRef } from 'react'
import type { Parada } from '../types'
import { ParadaDeRuta } from './ParadaDeRuta'

interface Props {
  paradas: Parada[]
  elegida: string | null
  recalculando: boolean
  onElegir: (id: string) => void
}

export function ListaDeParadas({ paradas, elegida, recalculando, onElegir }: Props) {
  const lista = useRef<HTMLOListElement>(null)
  // Pulsada en el mapa, la parada se trae a la vista.
  useEffect(() => {
    if (elegida === null) return
    const fila = lista.current?.querySelector(`[data-parada="${CSS.escape(elegida)}"]`)
    fila?.scrollIntoView?.({ block: 'nearest' })
  }, [elegida])

  return (
    <ol ref={lista} className="jornada__paradas" aria-label="Paradas en orden">
      {paradas.map((p) => (
        <ParadaDeRuta
          key={p.id}
          parada={p}
          elegida={p.id === elegida}
          recalculando={recalculando}
          onElegir={onElegir}
        />
      ))}
    </ol>
  )
}
