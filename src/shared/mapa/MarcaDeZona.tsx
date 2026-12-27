import { entradaDe } from '../ui/catalogo'
import './zonas.css'

/** El icono del propósito sobre su color, para las leyendas. */
export function MarcaDeZona({
  proposito,
  inactiva = false,
}: {
  proposito: string
  inactiva?: boolean
}) {
  return (
    <span
      className={`zona-marca zona--${proposito}${inactiva ? ' zona--inactiva' : ''}`}
      aria-hidden="true"
    >
      <span className={`i ${entradaDe('proposito', proposito).icono}`} />
    </span>
  )
}
