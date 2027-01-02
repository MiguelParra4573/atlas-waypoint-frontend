import { useCallback, useState } from 'react'
import { useParams } from 'react-router'
import { CabeceraPagina } from '../../../shared/ui/CabeceraPagina'
import { EnlaceInterno } from '../../../shared/ui/EnlaceInterno'
import { EtiquetaDeEstado } from '../../../shared/ui/EtiquetaDeEstado'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { diaLargo } from '../dias'
import type { Jornada } from '../types'
import { AccionesDeJornada } from './AccionesDeJornada'
import { CambiarVehiculo } from './CambiarVehiculo'
import './jornada.css'
import { darPaso, noExiste, reintentarTrazo, type Paso } from './jornadaApi'
import { MapaDeRuta } from './MapaDeRuta'
import { PanelDeParadas } from './PanelDeParadas'
import { ProblemasDeJornada } from './ProblemasDeJornada'
import { accionesDe, esDelVehiculo, impideConfirmar, problemasDeLaJornada } from './reglas'
import { ResumenDeRuta } from './ResumenDeRuta'
import { SinJornada } from './SinJornada'
import { useCambios } from './useCambios'
import { useEjecutar } from './useEjecutar'
import { useJornada } from './useJornada'
import { useOrdenDeJornada } from './useOrdenDeJornada'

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

const HECHO: Record<Paso, string> = {
  confirm: 'Jornada confirmada',
  reopen: 'Jornada reabierta para corregir',
  cancel: 'Jornada cancelada',
}

const encabezado = (j: Jornada) =>
  [diaLargo(j.date), j.driverName ?? 'Sin conductor', `Sale de ${j.center.name}`]
    .join(' · ')
    .replace(/^./, (l) => l.toUpperCase())

function Ruta({ jornada: j, sinActualizar }: { jornada: Jornada; sinActualizar: boolean }) {
  const acciones = accionesDe(j.status, useTienePermiso('GESTIONAR_ENTREGAS'))
  const { avisar } = useToast()
  const { hacer, ocupado: guardando } = useCambios(j.id)
  const ejecutar = useEjecutar(hacer)
  const { paradas, reordenar, recalculando } = useOrdenDeJornada(j, hacer)
  const ocupado = guardando || recalculando
  const [elegida, setElegida] = useState<string | null>(null)
  const elegir = useCallback((id: string) => setElegida(id), [])
  const [cambiandoVehiculo, setCambiandoVehiculo] = useState(false)
  const pedirOtroVehiculo = () => setCambiandoVehiculo(true)
  const problemas = problemasDeLaJornada(j)
  const confirmada = j.status === 'CONFIRMED'
  const hoja = (
    <EnlaceInterno
      a={`/jornadas/${j.id}/hoja`}
      icono="imprimir"
      variante={confirmada ? 'primaria' : 'secundaria'}
      tamano="alto"
    >
      Hoja de ruta
    </EnlaceInterno>
  )

  const dar = (paso: Paso) => ejecutar((version) => darPaso(j.id, paso, version), HECHO[paso])
  const reintentar = async () => {
    const nueva = await ejecutar((version) => reintentarTrazo(j.id, version))
    if (!nueva) return
    if (nueva.route.status === 'READY') avisar('Trazo calculado')
    else avisar('Seguimos sin poder trazar la ruta. Inténtalo en un momento.', 'error')
  }

  return (
    <section className="pagina jornada">
      <CabeceraPagina
        volver={{ a: `/jornadas?dia=${j.date}`, destino: 'Jornadas' }}
        titulo={j.vehicle.plate}
        claseTitulo="a-placa a-placa--grande"
        estado={<EtiquetaDeEstado catalogo="jornada" codigo={j.status} conIcono />}
        detalle={encabezado(j)}
        acciones={
          j.status !== 'CANCELLED' && (
            <>
              {confirmada && hoja}
              {(acciones.cancelar || acciones.reabrir) && (
                <AccionesDeJornada
                  jornada={j}
                  acciones={acciones}
                  impedida={problemas.some((p) => impideConfirmar(p.codigo))}
                  ocupado={ocupado}
                  conVehiculo={!problemas.some((p) => esDelVehiculo(p.codigo))}
                  onPaso={dar}
                  onCambiarVehiculo={pedirOtroVehiculo}
                />
              )}
              {!confirmada && hoja}
            </>
          )
        }
      />
      {sinActualizar && (
        <p role="status" className="jornada__aviso is-wa">
          No se pudo actualizar. Se muestran los últimos datos recibidos.
        </p>
      )}
      <ResumenDeRuta jornada={j} recalculando={recalculando} />
      <ProblemasDeJornada
        jornada={j}
        problemas={problemas}
        acciones={acciones}
        ocupado={ocupado}
        onReintentarTrazo={acciones.editar ? () => void reintentar() : undefined}
        onCambiarVehiculo={acciones.cambiarVehiculo ? pedirOtroVehiculo : undefined}
      />
      <div className="jornada__rejilla">
        <MapaDeRuta
          centro={j.center}
          paradas={paradas}
          regreso={j.route.returnPolyline}
          elegida={elegida}
          recalculando={recalculando}
          onElegir={elegir}
        />
        <PanelDeParadas
          jornada={j}
          paradas={paradas}
          editable={acciones.editar}
          elegida={elegida}
          onElegir={elegir}
          onReordenar={reordenar}
          recalculando={recalculando}
          guardando={guardando}
          hacer={hacer}
          onCancelarJornada={() => dar('cancel')}
        />
      </div>
      {cambiandoVehiculo && (
        <CambiarVehiculo
          jornada={j}
          hacer={hacer}
          onCerrar={() => setCambiandoVehiculo(false)}
          onCambiado={(placa) => {
            setCambiandoVehiculo(false)
            avisar(`La ruta pasa a ${placa}`)
          }}
        />
      )}
    </section>
  )
}
