import { lazy, Suspense, type ComponentType } from 'react'
import { FalloDeCarga } from './FalloDeCarga'

/**
 * Página que se descarga cuando se muestra por primera vez, con su estado de carga y su aviso de
 * fallo. El layout que la envuelve queda en pantalla mientras tanto.
 *
 * Cada llamada crea un componente distinto: al cambiar de página se monta un `Suspense` nuevo y se
 * ve la carga, aunque el router navegue dentro de una transición.
 */
export function diferida(cargar: () => Promise<ComponentType>): ComponentType {
  // Un bloque que ya no existe (despliegue nuevo) no vuelve a intentarse solo: se ofrece recargar.
  const Pagina = lazy<ComponentType>(() =>
    cargar().then(
      (pagina) => ({ default: pagina }),
      () => ({ default: FalloDeCarga }),
    ),
  )

  return function PaginaDiferida() {
    return (
      <Suspense
        fallback={
          <p role="status" className="pagina muted">
            Cargando página…
          </p>
        }
      >
        <Pagina />
      </Suspense>
    )
  }
}
