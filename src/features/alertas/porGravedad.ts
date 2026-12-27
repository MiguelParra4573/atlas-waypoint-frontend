import { nivelSeveridad } from '../../shared/ui/etiquetas'

interface Ordenable {
  severity: string
  triggeredAt: string | null
}

/** La más grave primero y, a igual gravedad, la más reciente. */
export function porGravedad(a: Ordenable, b: Ordenable): number {
  return (
    nivelSeveridad(b.severity) - nivelSeveridad(a.severity) ||
    (b.triggeredAt ?? '').localeCompare(a.triggeredAt ?? '')
  )
}
