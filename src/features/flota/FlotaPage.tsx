import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useNavigationType, useSearchParams } from 'react-router'
import { hoyEnQuito, sumarDias } from '../../shared/tiempo'
import { coincide, CONSULTA_ESTRECHA, CONSULTA_MENOS_MOVIMIENTO } from '../../shared/ui/medios'
import { ToastProvider } from '../../shared/ui/Toast'
import { AlertasOperativas } from '../alertas/AlertasOperativas'
import { useAlertas, useTotalesAlertas } from '../alertas/alertasQueries'
import { usePanelContraido } from '../alertas/usePanelContraido'
import { useResumenOperativo } from '../alertas/useResumenOperativo'
import { AvisoSinPosicion } from './AvisoSinPosicion'
import { PARAM_ALERTA, PARAM_VEHICULO } from './enlaceMapa'
import { FlotaMapa } from './FlotaMapa'
import { pedirSnapshot } from './flotaApi'
import { useFlotaStore } from './flotaStore'
import { KpisTorre } from './KpisTorre'
import { LeyendaMapa } from './LeyendaMapa'
import {
  contarPorEstado,
  esOperativo,
  filtrarVehiculos,
  tieneSenal,
  type FiltroEstado,
} from './listaFlota'
import { PanelVehiculos } from './PanelVehiculos'
import { useAvisoPicoYPlaca } from './picoYPlacaApi'
import { ResumenPicoYPlaca } from './ResumenPicoYPlaca'
import { useSeleccionStore } from './seleccionStore'
import { mantenerStream } from './streamFlota'
import { TarjetaFlotante } from './TarjetaFlotante'
import './torre.css'
import { useAhora } from './useAhora'
import { useZonasDeLaTorre } from './zonasDeLaTorre'

/** Lo que llega escrito en la dirección no se usa si no es un identificador. */
const ES_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function Torre() {
  const navigate = useNavigate()
  const cliente = useQueryClient()
  const busqueda = useSeleccionStore((s) => s.busqueda)
  const estado = useSeleccionStore((s) => s.filtro)
  const buscar = useSeleccionStore((s) => s.buscar)
  const filtrar = useSeleccionStore((s) => s.filtrar)
  // Solo lo que cambia con un clic: pasar el puntero no repinta la torre.
  const fijadoId = useSeleccionStore((s) => s.fijado?.id ?? null)
  const enfoque = useSeleccionStore((s) => s.enfoque)
  const lienzo = useRef<HTMLDivElement>(null)
  const vehiculos = useFlotaStore((s) => s.vehiculos)
  const ahora = useAhora()
  const alertas = useAlertas(0)
  const totales = useTotalesAlertas()
  const panel = usePanelContraido()
  const geocercas = useZonasDeLaTorre()
  // `useAhora` repinta cada pocos segundos: al pasar la medianoche cambian las fechas solas.
  const hoy = hoyEnQuito()
  const picoHoy = useAvisoPicoYPlaca(hoy)
  const picoManana = useAvisoPicoYPlaca(sumarDias(hoy, 1))

  const carga = useQuery({
    queryKey: ['flota', 'inicial'],
    queryFn: pedirSnapshot,
  })

  useEffect(() => {
    if (!carga.data) return
    useFlotaStore.getState().cargar(carga.data)
    const control = new AbortController()
    void mantenerStream(control.signal, cliente)
    return () => {
      control.abort()
      useFlotaStore.getState().reiniciar()
    }
  }, [carga.data, cliente])

  useEffect(() => () => useSeleccionStore.getState().reiniciar(), [])

  // Quien llega con `?vehiculo=` lo ve en el mapa una vez; con la flota recién pedida, no la que
  // quedó en caché de una visita anterior.
  const [parametros, setParametros] = useSearchParams()
  const pedido = parametros.get(PARAM_VEHICULO)
  const alertaPedida = parametros.get(PARAM_ALERTA)
  const sinPosicion = useSeleccionStore((s) => s.sinPosicion)
  const avisarSinPosicion = useSeleccionStore((s) => s.avisarSinPosicion)
  const flotaAlDia = carga.isFetchedAfterMount ? carga.data : undefined
  useEffect(() => {
    if (pedido === null || !flotaAlDia) return
    if (ES_ID.test(pedido)) {
      const vehiculo = useFlotaStore.getState().vehiculos[pedido]
      // De baja no está en el mapa: se ignora. Sin posición, se avisa.
      if (vehiculo && esOperativo(vehiculo)) {
        useSeleccionStore.getState().ubicar(vehiculo.id, alertaPedida)
      }
      if (!vehiculo) useSeleccionStore.getState().avisarSinPosicion(pedido)
    }
    setParametros(
      (actuales) => {
        actuales.delete(PARAM_VEHICULO)
        actuales.delete(PARAM_ALERTA)
        return actuales
      },
      { replace: true },
    )
  }, [pedido, alertaPedida, flotaAlDia, setParametros])

  // Al volver con «atrás» desde una ficha, su vehículo reaparece en el mapa con la tarjeta.
  const navegacion = useNavigationType()
  useEffect(() => {
    if (!flotaAlDia) return
    const { visto, recordar, ubicar } = useSeleccionStore.getState()
    if (visto === null) return
    recordar(null)
    const vehiculo = useFlotaStore.getState().vehiculos[visto]
    if (navegacion === 'POP' && vehiculo && esOperativo(vehiculo)) ubicar(vehiculo.id)
  }, [flotaAlDia, navegacion])

  // En el celular la lista y las alertas están lejos del mapa: hay que ir a verlo.
  useEffect(() => {
    if (!enfoque || !coincide(CONSULTA_ESTRECHA)) return
    const behavior = coincide(CONSULTA_MENOS_MOVIMIENTO) ? 'auto' : 'smooth'
    lienzo.current?.scrollIntoView?.({ block: 'start', behavior })
  }, [enfoque])

  const todos = useMemo(() => Object.values(vehiculos), [vehiculos])
  const lista = useMemo(() => filtrarVehiculos(todos, busqueda, estado), [todos, busqueda, estado])
  const conteos = useMemo(() => contarPorEstado(todos), [todos])
  const resumen = useResumenOperativo(alertas.data?.items)
  const operativos = conteos.TODOS
  const conSenal = todos.filter((v) => esOperativo(v) && tieneSenal(v, ahora)).length
  const verVehiculo = useCallback((id: string) => void navigate(`/vehiculos/${id}`), [navigate])
  // El fijado se ve en el mapa aunque la búsqueda o el filtro lo dejen fuera de la lista.
  const enMapa = useMemo(() => {
    const fijado = fijadoId ? vehiculos[fijadoId] : undefined
    return !fijado || !esOperativo(fijado) || lista.includes(fijado) ? lista : [...lista, fijado]
  }, [lista, vehiculos, fijadoId])
  const cambiarEstado = (nuevo: FiltroEstado) => {
    const fijado = fijadoId ? vehiculos[fijadoId] : undefined
    if (fijado && !esOperativo(fijado) && nuevo !== 'DECOMMISSIONED') {
      useSeleccionStore.getState().cerrar()
    }
    filtrar(nuevo)
  }
  // Una sola consulta para toda la lista: cada fila solo mira si su id está en el conjunto.
  const restringidosHoy = useMemo(
    () => new Set(picoHoy.data?.applies ? picoHoy.data.vehicles.map((v) => v.id) : []),
    [picoHoy.data],
  )

  if (carga.isPending) {
    return (
      <section className="pagina">
        <h1 className="sr">Torre de control</h1>
        <p role="status">Cargando flota…</p>
      </section>
    )
  }
  if (carga.isError) {
    return (
      <section className="pagina">
        <h1 className="sr">Torre de control</h1>
        <p role="alert">No se pudo cargar la flota.</p>
      </section>
    )
  }

  // Si hay más abiertas de las que caben en una respuesta, las cifras salen de las más recientes.
  const soloRecientes =
    alertas.data && alertas.data.total > alertas.data.items.length
      ? alertas.data.items.length
      : null
  // Las cifras reales; si no se pueden pedir, las que salen de lo que hay en la torre.
  const reales = totales.isError ? undefined : totales.data
  const abiertasEnTorre =
    soloRecientes === null ? (resumen?.abiertas ?? null) : (alertas.data?.total ?? null)
  return (
    <div className="torre">
      <h1 className="sr">Torre de control</h1>
      <KpisTorre
        conSenal={conSenal}
        total={operativos}
        activos={conteos.ACTIVE}
        disponibles={conteos.IDLE}
        alertasSinReconocer={reales?.unacknowledgedAlerts ?? resumen?.pendientes.length ?? null}
        alertasAbiertas={reales?.openAlerts ?? abiertasEnTorre}
        alertasParciales={!reales && soloRecientes !== null}
      />
      <div className={`torre__cuerpo${panel.contraido ? ' torre__cuerpo--ancho' : ''}`}>
        <PanelVehiculos
          vehiculos={lista}
          conteos={conteos}
          busqueda={busqueda}
          estado={estado}
          ahora={ahora}
          restringidosHoy={restringidosHoy}
          onBusqueda={buscar}
          onEstado={cambiarEstado}
          onVerDetalle={verVehiculo}
        />
        <div className="torre__centro">
          {sinPosicion !== null && fijadoId === null && (
            <AvisoSinPosicion id={sinPosicion} onCerrar={() => avisarSinPosicion(null)} />
          )}
          <ResumenPicoYPlaca hoy={picoHoy} manana={picoManana} />
          <div className="torre__lienzo" ref={lienzo}>
            <div className="torre__mapa">
              <FlotaMapa
                vehiculos={enMapa}
                ahora={ahora}
                zonas={geocercas.visibles ? geocercas.zonas : []}
              />
              <p className="torre__lugar">
                <strong>Quito</strong> {operativos} vehículos con posición
              </p>
              <LeyendaMapa
                conteos={conteos}
                sinSenal={operativos - conSenal}
                conBajas={estado === 'DECOMMISSIONED'}
                zonas={{
                  propositos: geocercas.zonas.map((z) => z.purpose),
                  visibles: geocercas.visibles,
                  mostrar: geocercas.mostrar,
                }}
              />
            </div>
            <TarjetaFlotante
              restringidosHoy={restringidosHoy}
              franjasHoy={picoHoy.data?.timeRanges ?? []}
              torre={{ items: alertas.data?.items, parcial: soloRecientes !== null }}
            />
          </div>
        </div>
        <AlertasOperativas
          enVivo={alertas.isFetchedAfterMount && resumen !== null && todos.length > 0}
          resumen={resumen}
          error={alertas.error}
          soloRecientes={soloRecientes}
          ahora={ahora}
          contraido={panel.contraido}
          onAlternar={panel.alternar}
        />
      </div>
    </div>
  )
}

export function FlotaPage() {
  return (
    <ToastProvider>
      <Torre />
    </ToastProvider>
  )
}
