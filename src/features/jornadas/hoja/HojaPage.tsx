import { useParams } from 'react-router'
import { EnlaceInterno } from '../../../shared/ui/EnlaceInterno'
import { noExiste } from '../detalle/jornadaApi'
import { SinJornada } from '../detalle/SinJornada'
import { useJornada } from '../detalle/useJornada'
import type { Jornada } from '../types'
import { BarraDeHoja } from './BarraDeHoja'
import { claveDeMapa } from './claveDeMapa'
import { Hoja } from './Hoja'
import './hoja.css'
import { useEsperaDeMapas } from './useEsperaDeMapas'

/** La hoja de ruta de un vehículo, tal como sale del papel. */
export function HojaPage() {
  const { id = '' } = useParams()
  return <Cargada key={id} id={id} />
}

function Cargada({ id }: { id: string }) {
  const { data, error, isError, isFetchedAfterMount, refetch } = useJornada(id)
  if (data && !noExiste(error)) {
    // Al papel no va lo que quedó en memoria sin volver a preguntar.
    return <Lista jornada={data} fresca={isFetchedAfterMount} sinActualizar={isError} />
  }
  if (error) return <SinJornada error={error} onReintentar={() => void refetch()} />
  return (
    <p role="status" className="hojas__estado">
      Cargando la hoja…
    </p>
  )
}

interface Props {
  jornada: Jornada
  fresca: boolean
  sinActualizar: boolean
}

function Lista({ jornada: j, fresca, sinActualizar }: Props) {
  const cancelada = j.status === 'CANCELLED'
  const { lista, vencida, marcar } = useEsperaDeMapas([claveDeMapa(j)], fresca && !cancelada)
  const volver = { a: `/jornadas/${j.id}`, texto: 'Volver a la ruta' }

  if (cancelada) {
    return (
      <div className="hojas__estado">
        <p role="alert">Esta jornada está cancelada: no tiene hoja de ruta.</p>
        <EnlaceInterno a={volver.a} icono="volver" tamano="alto">
          {volver.texto}
        </EnlaceInterno>
      </div>
    )
  }
  return (
    <main className="hojas">
      <BarraDeHoja volver={volver} lista={lista} />
      {sinActualizar && (
        <p role="alert" className="hojas__aviso">
          No se pudo actualizar: la hoja muestra los últimos datos recibidos.
        </p>
      )}
      <div className="hojas__papel">
        <Hoja jornada={j} vencida={vencida} onMapaCargado={marcar} />
      </div>
    </main>
  )
}
