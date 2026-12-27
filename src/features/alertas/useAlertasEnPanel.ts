import { useCallback, useEffect, useRef, useState } from 'react'
import { esperaDeSalida } from '../../shared/ui/movimiento'
import type { AlertaOperativa } from './operativas'

export const RESALTE_MS = 2000
/** Más que estas a la vez entran o salen en bloque, sin animarse una por una. */
export const MAX_ANIMADAS = 5

export type FilaPanel = AlertaOperativa & {
  /**
   * `nueva` entra deslizándose y resaltada; `bloque` solo resaltada; `saliendo` se desvanece;
   * `atendida` ya no está pendiente pero se queda en su sitio mientras se usa la lista.
   */
  fase?: 'nueva' | 'bloque' | 'saliendo' | 'atendida'
}

export function reconciliar(
  previas: readonly FilaPanel[],
  actuales: readonly AlertaOperativa[],
  { animar, retener }: { animar: boolean; retener: boolean },
): FilaPanel[] {
  if (!animar) return [...actuales]
  const porId = new Map(actuales.map((a) => [a.alerta.id, a]))
  const conocidas = new Map(previas.map((f) => [f.alerta.id, f]))
  const resaltada = (f?: FilaPanel) =>
    f?.fase === 'nueva' || f?.fase === 'bloque' ? { fase: f.fase } : {}

  if (retener) {
    return previas.map((previa): FilaPanel => {
      const actual = porId.get(previa.alerta.id)
      return actual
        ? { ...actual, ...resaltada(previa) }
        : { alerta: previa.alerta, placa: previa.placa, fase: 'atendida' }
    })
  }

  const esNueva = (id: string) => {
    const previa = conocidas.get(id)
    return !previa || previa.fase === 'saliendo'
  }
  const entran = actuales.filter((a) => esNueva(a.alerta.id)).length
  const filas = actuales.map((a): FilaPanel => {
    if (!esNueva(a.alerta.id)) return { ...a, ...resaltada(conocidas.get(a.alerta.id)) }
    return { ...a, fase: entran > MAX_ANIMADAS ? 'bloque' : 'nueva' }
  })

  const salen = previas.filter((f) => !porId.has(f.alerta.id))
  const recien = salen.filter((f) => f.fase !== 'saliendo').length
  if (esperaDeSalida() > 0 && recien <= MAX_ANIMADAS) {
    // Cada una se desvanece en el sitio donde estaba.
    for (const fila of salen) {
      filas.splice(previas.indexOf(fila), 0, { ...fila, fase: 'saliendo' })
    }
  }
  return filas
}

interface Estado {
  entrada: readonly AlertaOperativa[] | null
  enVivo: boolean
  retener: boolean
  filas: FilaPanel[]
}

/**
 * Las filas del panel de la torre. Mientras se usa la lista (`enUso`) no cambian ni de sitio ni de
 * número, para no llevar el clic a otro vehículo; las que llegan se cuentan aparte.
 *
 * @param enVivo ya se vio la carga inicial: desde ahí, lo que cambie se anima.
 */
export function useAlertasEnPanel(
  pendientes: readonly AlertaOperativa[],
  { enVivo, enUso }: { enVivo: boolean; enUso: boolean },
) {
  const [estado, setEstado] = useState<Estado>({
    entrada: null,
    enVivo: false,
    retener: false,
    filas: [],
  })

  let actual = estado
  const retener = enUso && estado.filas.length > 0
  if (estado.entrada !== pendientes || estado.enVivo !== enVivo || estado.retener !== retener) {
    // La primera vez en vivo es la línea de base: todavía no hay con qué comparar.
    const filas = reconciliar(estado.filas, pendientes, {
      animar: enVivo && estado.enVivo,
      retener,
    })
    actual = { entrada: pendientes, enVivo, retener, filas }
    setEstado(actual)
  }

  const relojes = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    for (const { alerta, fase } of actual.filas) {
      if (!fase || fase === 'atendida') continue
      const sale = fase === 'saliendo'
      const clave = `${alerta.id}:${sale ? 'sale' : 'resalte'}`
      if (relojes.current.has(clave)) continue
      const vence = () => {
        relojes.current.delete(clave)
        setEstado((e) => ({
          ...e,
          filas: e.filas.flatMap((f) => {
            if (f.alerta.id !== alerta.id) return [f]
            if (sale) return f.fase === 'saliendo' ? [] : [f]
            return f.fase === 'nueva' || f.fase === 'bloque'
              ? [{ alerta: f.alerta, placa: f.placa }]
              : [f]
          }),
        }))
      }
      relojes.current.set(clave, setTimeout(vence, sale ? esperaDeSalida() : RESALTE_MS))
    }
  }, [actual.filas])

  useEffect(() => {
    const activos = relojes.current
    return () => {
      activos.forEach(clearTimeout)
      activos.clear()
    }
  }, [])

  const enLista = new Set(actual.filas.map((f) => f.alerta.id))
  const porAplicar = actual.retener ? pendientes.filter((p) => !enLista.has(p.alerta.id)) : []

  /** Pone la lista al día aunque se esté usando. */
  const aplicar = useCallback(() => {
    setEstado((e) => ({
      ...e,
      filas: reconciliar(e.filas, e.entrada ?? [], { animar: true, retener: false }),
    }))
  }, [])

  return { filas: actual.filas, porAplicar, aplicar }
}
