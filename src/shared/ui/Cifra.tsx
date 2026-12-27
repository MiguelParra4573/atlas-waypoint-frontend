import { useEffect, useRef } from 'react'
import { DUR_PANEL_MS } from './movimiento'

/** Cambios más seguidos que esto (o recién montada la cifra) no se realzan: solo titilarían. */
export const CALMA_MS = 5000

interface Props {
  valor: string | number
  className?: string
  /** `false` para cifras que crecen solas sin parar. */
  realzar?: boolean
}

const sinDato = (valor: string | number) => valor === '—' || valor === 'Sin datos'

/** Cifra de un indicador, con un destello breve cuando cambia. */
export function Cifra({ valor, className, realzar = true }: Props) {
  const elemento = useRef<HTMLSpanElement>(null)
  const anterior = useRef(valor)
  const ultimoCambio = useRef<number | null>(null)

  useEffect(() => {
    ultimoCambio.current ??= Date.now()
    const previo = anterior.current
    if (previo === valor) return
    anterior.current = valor
    const enCalma = Date.now() - ultimoCambio.current >= CALMA_MS
    ultimoCambio.current = Date.now()
    const span = elemento.current
    if (!realzar || !enCalma || sinDato(previo) || !span) return
    span.classList.add('cifra--cambio')
    const reloj = setTimeout(() => span.classList.remove('cifra--cambio'), DUR_PANEL_MS)
    return () => {
      clearTimeout(reloj)
      span.classList.remove('cifra--cambio')
    }
  }, [valor, realzar])

  return (
    <span ref={elemento} className={className ? `cifra ${className}` : 'cifra'}>
      {valor}
    </span>
  )
}
