import { useCallback, useState } from 'react'
import { useParams } from 'react-router'
import { CabeceraPagina } from '../../../shared/ui/CabeceraPagina'
import { EtiquetaDeEstado } from '../../../shared/ui/EtiquetaDeEstado'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useTienePermiso } from '../../auth/sessionStore'
import { diaLargo } from '../dias'
import type { Jornada } from '../types'
import './jornada.css'
import { noExiste } from './jornadaApi'
import { ListaDeParadas } from './ListaDeParadas'
import { MapaDeRuta } from './MapaDeRuta'
import { ProblemasDeJornada } from './ProblemasDeJornada'
import { accionesDe } from './reglas'
import { ResumenDeRuta } from './ResumenDeRuta'
import { SinJornada } from './SinJornada'
import { useJornada } from './useJornada'

/** La ruta de reparto de un vehículo en un día, para revisarla, corregirla y confirmarla. */
export function JornadaPage() {
  const { id = '' } = useParams()
  // Con otra ruta se empieza de cero: nada de la anterior debe quedar a medias.
  return (
    <ToastProvider>
      <Cargada key={id} id={id} />
    </ToastProvider>
  )
}

function Cargada({ id }: { id: string }) {
  const { data, error, isError, refetch } = useJornada(id)
  // Con la ruta en pantalla, un refresco que falla no la borra; que ya no exista, sí.
  if (data && !noExiste(error)) return <Ruta jornada={data} sinActualizar={isError} />
  if (error) return <SinJornada error={error} onReintentar={() => void refetch()} />
  return (
    <p role="status" className="pagina">
      Cargando la ruta…
    </p>
  )
}

function Ruta({ jornada: j, sinActualizar }: { jornada: Jornada; sinActualizar: boolean }) {
  const acciones = accionesDe(j.status, useTienePermiso('GESTIONAR_ENTREGAS'))
  const [elegida, setElegida] = useState<string | null>(null)
  const elegir = useCallback((id: string) => setElegida(id), [])
  const recalculando = false

  return (
    <section className="pagina jornada">
      <CabeceraPagina
        volver={{ a: `/jornadas?dia=${j.date}`, destino: 'Jornadas' }}
        titulo={j.vehicle.plate}
        claseTitulo="a-placa a-placa--grande"
        estado={<EtiquetaDeEstado catalogo="jornada" codigo={j.status} conIcono />}
        detalle={[diaLargo(j.date), j.driverName ?? 'Sin conductor', `Sale de ${j.center.name}`]
          .join(' · ')
          .replace(/^./, (l) => l.toUpperCase())}
      />
      {sinActualizar && (
        <p role="status" className="jornada__aviso is-wa">
          No se pudo actualizar. Se muestran los últimos datos recibidos.
        </p>
      )}
      <ResumenDeRuta jornada={j} recalculando={recalculando} />
      <ProblemasDeJornada
        jornada={j}
        editable={acciones.editar}
        porConfirmar={acciones.confirmar}
      />
      <div className="jornada__rejilla">
        <MapaDeRuta
          centro={j.center}
          paradas={j.stops}
          regreso={j.route.returnPolyline}
          elegida={elegida}
          recalculando={recalculando}
          onElegir={elegir}
        />
        <section className="jornada__lado" aria-label="Paradas">
          <h2 className="a-h2">Paradas</h2>
          <p className="muted">El orden es una sugerencia: puedes cambiarlo.</p>
          <ListaDeParadas
            paradas={j.stops}
            elegida={elegida}
            recalculando={recalculando}
            onElegir={elegir}
          />
        </section>
      </div>
    </section>
  )
}
