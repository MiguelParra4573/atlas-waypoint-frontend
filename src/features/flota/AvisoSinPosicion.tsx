import { Link } from 'react-router'
import { coincide, CONSULTA_ESTRECHA } from '../../shared/ui/medios'
import { useVehicleDetail } from '../vehiculo/vehiculoApi'

/** En el celular el mapa queda lejos: hay que llevar el aviso a la vista. */
const mostrar = (aviso: HTMLElement | null) => {
  if (aviso && coincide(CONSULTA_ESTRECHA)) aviso.scrollIntoView?.({ block: 'nearest' })
}

/** Se pidió ver en el mapa un vehículo que no está en él: se dice, en vez de no hacer nada. */
export function AvisoSinPosicion({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  // Solo para saber la placa; si el vehículo no existe no se dice nada.
  const placa = useVehicleDetail(id, { staleTime: 30_000 }).data?.plate
  return (
    <div role="status">
      {placa && (
        <p ref={mostrar} className="torre__sin-posicion is-wa">
          <span>{placa} no tiene posición en el mapa.</span>
          <Link to={`/vehiculos/${id}`}>Ver su ficha</Link>
          <button type="button" className="a-icon-btn" aria-label="Cerrar aviso" onClick={onCerrar}>
            <span className="i i-x" aria-hidden="true" />
          </button>
        </p>
      )}
    </div>
  )
}
