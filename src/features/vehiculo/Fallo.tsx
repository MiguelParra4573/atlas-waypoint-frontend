import { Boton } from '../../shared/ui/Boton'

/** Una parte de la ficha no se pudo cargar: se dice en claro y se puede volver a pedir. */
export function Fallo({ que, onReintentar }: { que: string; onReintentar: () => void }) {
  return (
    <div className="ficha__fallo">
      <p role="alert">No pudimos cargar {que}.</p>
      <Boton icono="reintentar" tamano="alto" onClick={onReintentar}>
        Reintentar
      </Boton>
    </div>
  )
}
