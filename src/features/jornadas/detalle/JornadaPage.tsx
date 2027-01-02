import { useCallback, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { Boton } from '../../../shared/ui/Boton'
import { CabeceraPagina } from '../../../shared/ui/CabeceraPagina'
import { EtiquetaDeEstado } from '../../../shared/ui/EtiquetaDeEstado'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { diaLargo } from '../dias'
import type { Jornada, PaqueteDeParada } from '../types'
import { AccionesDeJornada } from './AccionesDeJornada'
import { AgregarPaquete } from './AgregarPaquete'
import { CambiarVehiculo } from './CambiarVehiculo'
import './jornada.css'
import {
  darPaso,
  guardarOrden,
  noExiste,
  quitarPaquete,
  reintentarTrazo,
  type Paso,
} from './jornadaApi'
import { ListaDeParadas } from './ListaDeParadas'
import { MapaDeRuta } from './MapaDeRuta'
import { ProblemasDeJornada } from './ProblemasDeJornada'
import { QuitarPaquete } from './QuitarPaquete'
import {
  accionesDe,
  enOrden,
  esDelVehiculo,
  impideConfirmar,
  problemasDeLaJornada,
  totalDePaquetes,
} from './reglas'
import { ResumenDeRuta } from './ResumenDeRuta'
import { SinJornada } from './SinJornada'
import { useCambios } from './useCambios'
import { useEjecutar } from './useEjecutar'
import { useJornada } from './useJornada'
import { useOrdenDeParadas } from './useOrdenDeParadas'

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

const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : '')

function Ruta({ jornada: j, sinActualizar }: { jornada: Jornada; sinActualizar: boolean }) {
  const acciones = accionesDe(j.status, useTienePermiso('GESTIONAR_ENTREGAS'))
  const [elegida, setElegida] = useState<string | null>(null)
  const elegir = useCallback((id: string) => setElegida(id), [])
  const { avisar } = useToast()
  const { hacer, ocupado: guardando } = useCambios(j.id)
  const ejecutar = useEjecutar(hacer)
  const [cambiandoVehiculo, setCambiandoVehiculo] = useState(false)
  const guardar = useCallback(
    (stopIds: string[]) => hacer((version) => guardarOrden(j.id, version, stopIds)),
    [hacer, j.id],
  )
  const sinGuardar = useCallback(
    (error: unknown) => avisar(`No se guardó el orden. ${mensajeDe(error)}`, 'error'),
    [avisar],
  )
  const { pedido, reordenar } = useOrdenDeParadas(j.stops, guardar, sinGuardar)
  const paradas = useMemo(() => enOrden(j.stops, pedido), [j.stops, pedido])
  const recalculando = pedido !== null
  const ocupado = guardando || recalculando

  const pasos: Record<Paso, string> = {
    confirm: 'Jornada confirmada',
    reopen: 'Jornada reabierta para corregir',
    cancel: 'Jornada cancelada',
  }
  const dar = (paso: Paso) => ejecutar((version) => darPaso(j.id, paso, version), pasos[paso])
  const reintentar = async () => {
    const nueva = await ejecutar((version) => reintentarTrazo(j.id, version))
    if (!nueva) return
    if (nueva.route.status === 'READY') avisar('Trazo calculado')
    else avisar('Seguimos sin poder trazar la ruta. Inténtalo en un momento.', 'error')
  }
  const problemas = problemasDeLaJornada(j)

  const [agregando, setAgregando] = useState(false)
  /** Si era el único se decide al preguntar: al quitar otro, la pregunta no debe cambiar. */
  const [quitando, setQuitando] = useState<{
    paquete: PaqueteDeParada
    esElUltimo: boolean
  } | null>(null)
  const preguntarSiQuitar = (paquete: PaqueteDeParada) =>
    setQuitando({ paquete, esElUltimo: totalDePaquetes(j.stops) === 1 })
  const tituloDeParadas = useRef<HTMLHeadingElement>(null)
  const quitar = async (paquete: PaqueteDeParada) => {
    const nueva = await ejecutar(
      (version) => quitarPaquete(j.id, version, paquete.deliveryId),
      `Quitamos ${paquete.code}`,
    )
    setQuitando(null)
    // La fila desaparece con el botón que tenía el foco.
    if (nueva) tituloDeParadas.current?.focus()
  }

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
        acciones={
          (acciones.cancelar || acciones.reabrir) && (
            <AccionesDeJornada
              jornada={j}
              acciones={acciones}
              impedida={problemas.some((p) => impideConfirmar(p.codigo))}
              ocupado={ocupado}
              conVehiculo={!problemas.some((p) => esDelVehiculo(p.codigo))}
              onPaso={dar}
              onCambiarVehiculo={() => setCambiandoVehiculo(true)}
            />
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
        onCambiarVehiculo={acciones.cambiarVehiculo ? () => setCambiandoVehiculo(true) : undefined}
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
        <section className="jornada__lado" aria-label="Paradas">
          <div className="jornada__titulo">
            <h2 ref={tituloDeParadas} tabIndex={-1} className="a-h2">
              Paradas
            </h2>
            {acciones.editar && (
              <Boton
                icono="crear"
                tamano="alto"
                disabled={ocupado}
                onClick={() => setAgregando(true)}
              >
                Agregar paquete
              </Boton>
            )}
          </div>
          {acciones.editar && (
            <p className="muted">El orden es una sugerencia: puedes cambiarlo.</p>
          )}
          <ListaDeParadas
            paradas={paradas}
            elegida={elegida}
            recalculando={recalculando}
            onElegir={elegir}
            onReordenar={acciones.editar ? reordenar : undefined}
            // Mientras viaja el orden se puede seguir moviendo; con otro cambio, no.
            ocupada={guardando && !recalculando}
            onQuitar={acciones.editar ? preguntarSiQuitar : undefined}
            sinQuitar={ocupado}
          />
        </section>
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
      {agregando && (
        <AgregarPaquete
          jornada={j}
          hacer={hacer}
          onCerrar={() => setAgregando(false)}
          onAgregado={(codigo) => {
            setAgregando(false)
            avisar(`Agregamos ${codigo}`)
          }}
        />
      )}
      <QuitarPaquete
        paquete={quitando?.paquete ?? null}
        esElUltimo={quitando?.esElUltimo ?? false}
        procesando={ocupado}
        onQuitar={(paquete) => void quitar(paquete)}
        onCancelarJornada={() => void dar('cancel').then(() => setQuitando(null))}
        onCerrar={() => setQuitando(null)}
      />
    </section>
  )
}
