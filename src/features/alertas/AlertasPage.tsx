import { useEffect, useRef, useState } from 'react'
import { BarraFiltros } from '../../shared/ui/BarraFiltros'
import { Boton } from '../../shared/ui/Boton'
import { Cifra } from '../../shared/ui/Cifra'
import { Paginador } from '../../shared/ui/Paginador'
import { SinResultados } from '../../shared/ui/SinResultados'
import { ToastProvider } from '../../shared/ui/Toast'
import { useFilasNuevas } from '../../shared/ui/useFilasNuevas'
import { useEnUso } from '../../shared/ui/useEnUso'
import { useToast } from '../../shared/ui/useToast'
import { useTienePermiso } from '../auth/sessionStore'
import { useAhora } from '../flota/useAhora'
import type { VehiculoEnBandeja } from './alertasApi'
import { sinReconocer, useBandeja, useReconocerVarias } from './alertasQueries'
import './bandeja.css'
import { FilaVehiculo } from './FilaVehiculo'
import { focoTrasReconocer } from './focoTrasReconocer'
import { mensajeReconocimiento } from './mensajeReconocimiento'
import { useBandejaQuieta } from './useBandejaQuieta'
import { useVistaBandeja } from './vistaBandeja'

const NINGUNO: ReadonlySet<string> = new Set()
/** Por vehículo, las alertas pendientes que había al marcarlo: las que llegan después no van. */
const SIN_SELECCION: ReadonlyMap<string, ReadonlySet<string>> = new Map()
/** Casilla de la página: marcada, vacía o a medias. */
function CasillaPagina({
  marcadas,
  posibles,
  bloqueada,
  onCambio,
}: {
  marcadas: number
  posibles: number
  bloqueada: boolean
  onCambio: (marcar: boolean) => void
}) {
  return (
    <label className="bandeja__casilla">
      <input
        type="checkbox"
        aria-label="Seleccionar toda la página"
        ref={(casilla) => {
          if (casilla) casilla.indeterminate = marcadas > 0 && marcadas < posibles
        }}
        checked={posibles > 0 && marcadas === posibles}
        disabled={bloqueada || posibles === 0}
        onChange={(e) => onCambio(e.target.checked)}
      />
    </label>
  )
}

function Bandeja() {
  const vista = useVistaBandeja()
  const { pagina, tamano, irA, hayFiltros } = vista
  const { tipo, gravedad, estado } = vista.valores
  const placa = vista.valores.placa ?? ''
  const consulta = useBandeja({
    type: tipo,
    severity: gravedad,
    status: estado,
    q: placa,
    page: pagina,
    size: tamano,
  })
  const reconocer = useReconocerVarias()
  const { avisar } = useToast()
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const ahora = useAhora()

  const { data, error, isPlaceholderData: anterior } = consulta
  const clave = JSON.stringify([tipo, gravedad, estado, placa, pagina, tamano])
  // Mientras se usa la lista (o se está reconociendo) no se reordena bajo el puntero.
  const uso = useEnUso('.bandeja__zona')
  const retener = uso.enUso || reconocer.isPending
  const quieta = useBandejaQuieta(data?.items, { clave: anterior ? null : clave, retener })
  const vehiculos = quieta.filas
  const lista = useRef<HTMLUListElement>(null)
  const bloqueado = reconocer.isPending || anterior
  const recientes = useFilasNuevas(data && !anterior ? vehiculos.map((v) => v.vehicleId) : null)

  // Los refrescos no cierran lo desplegado: se recuerda por vehículo.
  const [abiertas, setAbiertas] = useState(NINGUNO)
  const alternar = (id: string) =>
    setAbiertas((previas) => {
      const nuevas = new Set(previas)
      if (!nuevas.delete(id)) nuevas.add(id)
      return nuevas
    })

  // La selección vale solo para lo que está en pantalla: otra página u otros filtros la vacían, y
  // quien deja de estar o ya no tiene pendiente nada de lo marcado sale de ella.
  const posibles = vehiculos.filter((v) => sinReconocer(v).length > 0)
  const marcadasDe = (v: VehiculoEnBandeja, ids: ReadonlySet<string>) =>
    sinReconocer(v).filter((id) => ids.has(id))
  const [seleccion, setSeleccion] = useState({ clave, porVehiculo: SIN_SELECCION })
  let marcadas = seleccion.porVehiculo
  if (seleccion.clave !== clave) {
    marcadas = SIN_SELECCION
  } else if (data && !anterior) {
    const vigentes = [...marcadas].filter(([id, ids]) =>
      posibles.some((v) => v.vehicleId === id && marcadasDe(v, ids).length > 0),
    )
    if (vigentes.length !== marcadas.size) marcadas = new Map(vigentes)
  }
  if (marcadas !== seleccion.porVehiculo) setSeleccion({ clave, porVehiculo: marcadas })
  const marcar = (porVehiculo: ReadonlyMap<string, ReadonlySet<string>>) =>
    setSeleccion({ clave, porVehiculo })
  const conSusPendientes = (v: VehiculoEnBandeja): [string, ReadonlySet<string>] => [
    v.vehicleId,
    new Set(sinReconocer(v)),
  ]

  const elegidos = posibles.filter((v) => marcadas.has(v.vehicleId))
  const idsElegidos = elegidos.flatMap((v) => marcadasDe(v, marcadas.get(v.vehicleId) ?? NINGUNO))

  // Si la página quedó más allá del final (se cerraron alertas), pasa a la última.
  const ultima = data ? Math.max(0, Math.ceil(data.total / tamano) - 1) : 0
  const fueraDeRango = Boolean(data) && !anterior && !retener && pagina > ultima
  useEffect(() => {
    if (fueraDeRango) irA(ultima, true)
  }, [fueraDeRango, ultima, irA])

  const onReconocer = (ids: string[], boton: HTMLElement) => {
    const enfocar = focoTrasReconocer(boton)
    reconocer.mutate(ids, {
      onSuccess: (resultado) => {
        quieta.marcarReconocidas(resultado.confirmadas)
        avisar(mensajeReconocimiento(resultado), resultado.error ? 'error' : 'ok')
        // Todavía no consta que terminó, así que la lista sigue quieta mientras llega el foco.
        enfocar()
      },
    })
  }

  const totales = [
    { nombre: 'Vehículos con alertas', valor: data?.total },
    { nombre: 'Alertas abiertas', valor: data?.openAlerts },
    { nombre: 'Sin reconocer', valor: data?.unacknowledgedAlerts },
  ]

  return (
    <section className="pagina bandeja">
      <h1 className="a-h1">Alertas</h1>

      <dl className="bandeja__totales" aria-label="Totales">
        {totales.map((t) => (
          <div key={t.nombre} className="a-card">
            <dt>{t.nombre}</dt>
            <dd className="num">
              <Cifra valor={t.valor ?? '—'} />
            </dd>
          </div>
        ))}
      </dl>

      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar alertas"
        resultados={anterior ? undefined : data?.total}
        unidad={['vehículo', 'vehículos']}
      />

      {consulta.isPending && (
        <p role="status" className="muted">
          Cargando alertas…
        </p>
      )}
      {error && (
        <div className="bandeja__fallo">
          <p role="alert">
            {data ? 'No pudimos actualizar las alertas.' : 'No pudimos cargar las alertas.'}{' '}
            {error.message}
          </p>
          <Boton icono="reintentar" tamano="alto" onClick={() => void consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      )}
      {data && data.total === 0 && !anterior && vehiculos.length === 0 && (
        <SinResultados
          filtrado={hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ninguna alerta coincide con los filtros"
        >
          <p className="a-h2">Todo en orden</p>
          <p className="muted">No hay alertas abiertas.</p>
        </SinResultados>
      )}

      {vehiculos.length > 0 && (
        <div className="bandeja__zona" {...uso.puntero} {...uso.teclado}>
          <div className="bandeja__lista a-card" aria-busy={anterior} data-foco="bloque">
            {puedeReconocer && (
              <div className="bandeja__acciones">
                <CasillaPagina
                  marcadas={elegidos.length}
                  posibles={posibles.length}
                  bloqueada={bloqueado}
                  onCambio={(todo) =>
                    marcar(todo ? new Map(posibles.map(conSusPendientes)) : SIN_SELECCION)
                  }
                />
                <span aria-live="polite">
                  {elegidos.length === 0
                    ? 'Seleccionar toda la página'
                    : `${elegidos.length} ${
                        elegidos.length === 1 ? 'vehículo seleccionado' : 'vehículos seleccionados'
                      } · ${idsElegidos.length} sin reconocer`}
                </span>
                <Boton
                  icono="confirmar"
                  variante="primaria"
                  className="bandeja__reconocer"
                  disabled={bloqueado || idsElegidos.length === 0}
                  onClick={(e) => onReconocer(idsElegidos, e.currentTarget)}
                >
                  Reconocer seleccionadas
                </Boton>
              </div>
            )}
            <ul ref={lista} tabIndex={-1} data-foco="titulo" aria-label="Vehículos con alertas">
              {vehiculos.map((v) => (
                <FilaVehiculo
                  key={v.vehicleId}
                  nueva={recientes.has(v.vehicleId)}
                  filtrada={Boolean(tipo || gravedad || estado)}
                  vehiculo={v}
                  ahora={ahora}
                  abierta={abiertas.has(v.vehicleId)}
                  onAlternar={() => alternar(v.vehicleId)}
                  puedeReconocer={puedeReconocer}
                  bloqueado={bloqueado}
                  onReconocer={onReconocer}
                  seleccionada={marcadas.has(v.vehicleId)}
                  onSeleccionar={(si) => {
                    const nuevas = new Map(marcadas)
                    if (si) nuevas.set(...conSusPendientes(v))
                    else nuevas.delete(v.vehicleId)
                    marcar(nuevas)
                  }}
                />
              ))}
            </ul>
          </div>
          <div className="bandeja__cambios" aria-live="polite">
            {quieta.hayCambios && (
              <button
                type="button"
                className="a-chip"
                onClick={() => {
                  quieta.aplicar()
                  // El botón desaparece: el foco se queda en la lista.
                  lista.current?.focus({ preventScroll: true })
                }}
              >
                Actualizar lista
              </button>
            )}
          </div>
        </div>
      )}

      {data && <Paginador pagina={Math.min(pagina, ultima)} total={data.total} onCambio={irA} />}
    </section>
  )
}

/** Bandeja de alertas abiertas: una fila por vehículo, la más grave primero. */
export function AlertasPage() {
  return (
    <ToastProvider>
      <Bandeja />
    </ToastProvider>
  )
}
