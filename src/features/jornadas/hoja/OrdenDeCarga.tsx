import type { Parada } from '../types'
import { fraseDeCarga } from './carga'

export function Casilla() {
  return <span className="hoja__casilla" aria-hidden="true" />
}

/** Lo que se sube primero va arriba; una casilla por paquete. */
export function OrdenDeCarga({ paradas }: { paradas: Parada[] }) {
  return (
    <section className="hoja__carga">
      <h2>Orden de carga</h2>
      <p>
        <strong>{fraseDeCarga(paradas.map((p) => p.letter))}</strong>
      </p>
      <ol aria-label="Orden de carga">
        {paradas.map((p) => (
          <li key={p.id}>
            <span className="hoja__letra">{p.letter}</span>
            <span className="hoja__codigos">
              {p.packages.map((q) => (
                <span key={q.deliveryId}>
                  <Casilla />
                  {q.code}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
