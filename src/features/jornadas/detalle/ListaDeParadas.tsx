import { useEffect, useRef, useState } from 'react'
import type { PaqueteDeParada, Parada } from '../types'
import { ParadaDeRuta } from './ParadaDeRuta'
import { enOrden, moverA } from './reglas'
import { useArrastre } from './useArrastre'

interface Props {
  paradas: Parada[]
  elegida: string | null
  recalculando: boolean
  onElegir: (id: string) => void
  /** Si falta, el orden no se cambia desde aquí. */
  onReordenar?: ((ids: string[]) => void) | undefined
  /** Hay otro cambio en camino: por ahora no se mueve nada. */
  ocupada?: boolean
  onQuitar?: ((paquete: PaqueteDeParada) => void) | undefined
  /** Hay algo sin terminar de guardar: por ahora no se quita. */
  sinQuitar?: boolean
}

const porId = (paradas: Parada[], id: string) => paradas.find((p) => p.id === id)

export function ListaDeParadas({
  paradas,
  elegida,
  recalculando,
  onElegir,
  onReordenar,
  ocupada = false,
  onQuitar,
  sinQuitar = false,
}: Props) {
  const lista = useRef<HTMLOListElement>(null)
  const [anuncio, setAnuncio] = useState('')
  const ids = paradas.map((p) => p.id)

  const pedir = (orden: string[], movida: string) => {
    const lugar = orden.indexOf(movida)
    const parada = porId(paradas, movida)
    setAnuncio(`${parada?.address} pasó al lugar ${lugar + 1} de ${orden.length}.`)
    onReordenar?.(orden)
  }
  const arrastre = useArrastre(lista, ids, pedir)
  const visibles = enOrden(paradas, arrastre.orden)

  // Al moverse la fila, el navegador suelta el foco del botón: se le devuelve.
  const enfocar = useRef<{ id: string; paso: number } | null>(null)
  useEffect(() => {
    const destino = enfocar.current
    if (!destino) return
    enfocar.current = null
    const selector = `[data-parada="${destino.id}"] [data-paso="${destino.paso}"]`
    lista.current?.querySelector<HTMLElement>(selector)?.focus()
  })

  // Pulsada en el mapa, la parada se trae a la vista.
  useEffect(() => {
    if (elegida === null) return
    const fila = lista.current?.querySelector(`[data-parada="${elegida}"]`)
    fila?.scrollIntoView?.({ block: 'nearest' })
  }, [elegida])

  const mover = (id: string, paso: -1 | 1) => {
    if (ocupada) return
    const destino = ids.indexOf(id) + paso
    if (destino < 0 || destino >= ids.length) return
    enfocar.current = { id, paso }
    pedir(moverA(ids, id, destino), id)
  }

  return (
    <>
      <ol ref={lista} className="jornada__paradas" aria-label="Paradas en orden">
        {visibles.map((p, i) => (
          <ParadaDeRuta
            key={p.id}
            parada={p}
            elegida={p.id === elegida}
            recalculando={recalculando}
            onElegir={onElegir}
            onQuitar={onQuitar}
            ocupada={sinQuitar}
            orden={
              onReordenar && {
                primera: i === 0,
                ultima: i === visibles.length - 1,
                ocupada,
                arrastrada: p.id === arrastre.arrastrada,
                onMover: (paso) => mover(p.id, paso),
                onAgarrar: (e) => {
                  if (!ocupada) arrastre.empezar(e, p.id)
                },
              }
            }
          />
        ))}
      </ol>
      <p role="status" className="sr">
        {anuncio}
      </p>
    </>
  )
}
