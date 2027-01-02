import { diaLargo } from '../dias'
import { enKilos } from '../problemas'
import type { CargaVehiculo } from './planificarApi'

/** Kilos contra capacidad de cada vehículo y día; primero los que se pasan. */
export function CargaPorVehiculo({ cargas }: { cargas: CargaVehiculo[] }) {
  if (cargas.length === 0) return null
  const ordenadas = [...cargas].sort(
    (a, b) =>
      Number(b.excessKg > 0) - Number(a.excessKg > 0) ||
      a.date.localeCompare(b.date) ||
      a.plate.localeCompare(b.plate),
  )
  const pasados = cargas.filter((c) => c.excessKg > 0).length

  return (
    // Con muchas, plegada: primero va lo que hay que corregir. El resumen ya avisa del exceso.
    <details className="plan__cargas" open={cargas.length <= 8}>
      <summary>
        Carga por vehículo y día
        {pasados > 0 && ` · ${pasados} ${pasados === 1 ? 'se pasa' : 'se pasan'} de peso`}
      </summary>
      <ul aria-label="Carga por vehículo y día">
        {ordenadas.map((c) => (
          <li key={`${c.plate}|${c.date}`} className={c.excessKg > 0 ? 'a-card is-er' : 'a-card'}>
            <span>
              <strong>{c.plate}</strong>{' '}
              {/^\d{4}-\d{2}-\d{2}$/.test(c.date) ? diaLargo(c.date) : c.date}
            </span>
            <span className="num">
              {c.capacityKg == null
                ? `${enKilos(c.totalKg)}, sin capacidad declarada`
                : `${enKilos(c.totalKg)} de ${enKilos(c.capacityKg)}`}
            </span>
            {c.excessKg > 0 && (
              <span className="plan__exceso">Se pasa {enKilos(c.excessKg)} de peso</span>
            )}
            {c.existingWorkdayId && (
              <span className="muted">Se sumará al borrador que ya existe</span>
            )}
          </li>
        ))}
      </ul>
      {pasados > 0 && (
        <p className="muted">
          El exceso no impide guardar el borrador, pero habrá que resolverlo antes de confirmar.
        </p>
      )}
    </details>
  )
}
