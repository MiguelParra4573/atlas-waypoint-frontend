import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { hoyEnQuito, sumarDias } from '../../shared/tiempo'
import { contarSinReconocer, useAlertas } from '../alertas/alertasQueries'
import { PanelAlertas } from '../alertas/PanelAlertas'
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
import { mantenerStream } from './streamFlota'
import './torre.css'
import { useAhora } from './useAhora'

export function FlotaPage() {
  const navigate = useNavigate()
  const cliente = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState<FiltroEstado>('TODOS')
  const vehiculos = useFlotaStore((s) => s.vehiculos)
  const ahora = useAhora()
  const alertas = useAlertas(0)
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

  const todos = useMemo(() => Object.values(vehiculos), [vehiculos])
  const lista = useMemo(() => filtrarVehiculos(todos, busqueda, estado), [todos, busqueda, estado])
  const conteos = useMemo(() => contarPorEstado(todos), [todos])
  const placas = useMemo(() => Object.fromEntries(todos.map((v) => [v.id, v.plate])), [todos])
  const operativos = conteos.TODOS
  const conSenal = todos.filter((v) => esOperativo(v) && tieneSenal(v, ahora)).length
  const verVehiculo = (id: string) => void navigate(`/vehiculos/${id}`)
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

  const abiertas = alertas.data
  return (
    <div className="torre">
      <h1 className="sr">Torre de control</h1>
      <KpisTorre
        conSenal={conSenal}
        total={operativos}
        activos={conteos.ACTIVE}
        disponibles={conteos.IDLE}
        alertasSinReconocer={abiertas ? contarSinReconocer(abiertas.items) : null}
        alertasAbiertas={abiertas ? abiertas.total : null}
      />
      <div className="torre__cuerpo">
        <PanelVehiculos
          vehiculos={lista}
          conteos={conteos}
          busqueda={busqueda}
          estado={estado}
          ahora={ahora}
          restringidosHoy={restringidosHoy}
          onBusqueda={setBusqueda}
          onEstado={setEstado}
          onSeleccionar={verVehiculo}
        />
        <div className="torre__centro">
          <ResumenPicoYPlaca hoy={picoHoy} manana={picoManana} />
          <div className="torre__mapa">
            <FlotaMapa vehiculos={lista} ahora={ahora} onSeleccionar={verVehiculo} />
            <p className="torre__lugar">
              <strong>Quito</strong> {operativos} vehículos con posición
            </p>
            <LeyendaMapa
              conteos={conteos}
              sinSenal={operativos - conSenal}
              conBajas={estado === 'DECOMMISSIONED'}
            />
          </div>
        </div>
        <PanelAlertas placas={placas} />
      </div>
    </div>
  )
}
