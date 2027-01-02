import { memo } from 'react'
import { Boton } from '../../shared/ui/Boton'
import { useFilasNuevas } from '../../shared/ui/useFilasNuevas'
import { etiquetaEstadoVehiculo, tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { kmhMostrados, nivelDeVelocidad } from '../../shared/velocidad'
import { entradaDe } from '../../shared/ui/catalogo'
import { SI } from '../../shared/ui/filtros'
import { BarraFiltros } from '../../shared/ui/BarraFiltros'
import { FranjaTotales } from '../../shared/ui/FranjaTotales'
import { SinResultados } from '../../shared/ui/SinResultados'
import type { Filtrado } from '../../shared/ui/useFiltros'
import type { ParametroDeLaTorre } from './filtrosTorre'
import { haceCuanto, tieneSenal, type FiltroEstado } from './listaFlota'
import { useSeleccionStore } from './seleccionStore'
import type { VehiculoEnVivo } from './types'

interface FilaProps {
  vehiculo: VehiculoEnVivo
  /** Antigüedad de la señal, o «Sin señal». */
  senal: string
  conSenal: boolean
  restringido: boolean
  /** Acaba de aparecer en la lista. */
  nueva: boolean
  onVerDetalle: (id: string) => void
}

const CLASE_DE_NIVEL = { ok: 'flota__kmh--ok', wa: 'flota__kmh--wa', er: 'flota__kmh--er' }

/** Los km/h con el color del semáforo; un exceso lleva además icono y se dice con palabras. */
function Velocidad({ vehiculo: v, conSenal }: { vehiculo: VehiculoEnVivo; conSenal: boolean }) {
  if (v.speedKmh === null) return <span className="num">—</span>
  const limite = conSenal ? v.speedLimitKmh : null
  const nivel = nivelDeVelocidad(v.speedKmh, limite)
  return (
    <span className={`num flota__kmh${nivel ? ` ${CLASE_DE_NIVEL[nivel]}` : ''}`}>
      {nivel === 'er' && (
        <>
          <span className={`i ${entradaDe('tipoAlerta', 'SPEEDING').icono}`} aria-hidden="true" />
          <span className="sr">Exceso de velocidad, límite {limite}: </span>
        </>
      )}
      {kmhMostrados(v.speedKmh, limite)} km/h
    </span>
  )
}

/** Solo se repinta si cambia su vehículo o si se le señala o fija: no con cada cambio de la flota. */
const Fila = memo(function Fila({
  vehiculo: v,
  senal,
  conSenal,
  restringido,
  nueva,
  onVerDetalle,
}: FilaProps) {
  const senalado = useSeleccionStore((s) => s.senalado === v.id)
  const fijado = useSeleccionStore((s) => s.fijado?.id === v.id)
  const senalar = useSeleccionStore((s) => s.senalar)
  const ubicar = useSeleccionStore((s) => s.ubicar)
  return (
    <li
      className={nueva ? 'flota__item fila-nueva' : 'flota__item'}
      data-senalado={senalado || undefined}
      data-fijado={fijado || undefined}
      onMouseEnter={() => senalar(v.id)}
      onMouseLeave={() => senalar(null)}
    >
      <button
        type="button"
        className="flota__fila"
        aria-current={fijado || undefined}
        onClick={() => ubicar(v.id)}
        onFocus={() => senalar(v.id)}
        onBlur={() => senalar(null)}
      >
        <span className="flota__linea">
          <span className="flota__identidad">
            <span className="a-placa">{v.plate}</span>
            {restringido && <span className="a-badge is-wa">Pico y placa hoy</span>}
          </span>
          <span className={`a-badge is-${tonoEstadoVehiculo(v.status)}`}>
            {etiquetaEstadoVehiculo(v.status)}
          </span>
        </span>
        <span className="flota__linea muted">
          <span>{senal}</span>
          <Velocidad vehiculo={v} conSenal={conSenal} />
        </span>
      </button>
      <Boton
        icono="revisar"
        className="flota__detalle"
        aria-label={`Ver detalle de ${v.plate}`}
        onClick={() => onVerDetalle(v.id)}
      />
    </li>
  )
})

/** Filtro de sí o no con cuántos vehículos lo cumplen. */
function Atajo({
  nombre,
  cuantos,
  puesto,
  alCambiar,
}: {
  nombre: string
  cuantos: number
  puesto: boolean
  alCambiar: (valor: string | null) => void
}) {
  return (
    <button
      type="button"
      className="a-chip"
      aria-pressed={puesto}
      onClick={() => alCambiar(puesto ? null : SI)}
    >
      {nombre} <span className="n">{cuantos}</span>
    </button>
  )
}

interface Props {
  /** Los que dejan pasar los filtros. */
  vehiculos: VehiculoEnVivo[]
  /** Vehículos por estado en toda la flota: no cambian al filtrar. */
  conteos: Record<FiltroEstado, number>
  /** Operativos sin señal. */
  sinSenal: number
  filtrado: Filtrado<ParametroDeLaTorre>
  ahora: number
  /** Vehículos con pico y placa hoy, por id. */
  restringidosHoy: ReadonlySet<string>
  onVerDetalle: (id: string) => void
}

export function PanelVehiculos({
  vehiculos,
  conteos,
  sinSenal,
  filtrado,
  ahora,
  restringidosHoy,
  onVerDetalle,
}: Props) {
  // Sin flota todavía no hay carga inicial con la que comparar.
  const { TODOS: operativos, ...porEstado } = conteos
  const hayFlota = operativos + porEstado.DECOMMISSIONED > 0
  const nuevas = useFilasNuevas(hayFlota ? vehiculos.map((v) => v.id) : null)
  return (
    <aside className="flota">
      <header className="flota__cab">
        <h2 className="a-h2">Flota</h2>
      </header>
      <BarraFiltros
        filtrado={filtrado}
        etiqueta="Filtrar la flota"
        resultados={vehiculos.length}
        unidad={['vehículo', 'vehículos']}
      />
      <FranjaTotales
        etiqueta="Vehículos por estado"
        catalogo="vehiculo"
        totales={porEstado}
        seleccionado={filtrado.valores.estado}
        alElegir={(estado) => filtrado.cambiar({ estado })}
      />
      <div className="flota__atajos" role="group" aria-label="Otros filtros">
        <Atajo
          nombre="Sin señal"
          cuantos={sinSenal}
          puesto={filtrado.valores.sinsenal === SI}
          alCambiar={(sinsenal) => filtrado.cambiar({ sinsenal })}
        />
        <Atajo
          nombre="Pico y placa hoy"
          cuantos={restringidosHoy.size}
          puesto={filtrado.valores.pico === SI}
          alCambiar={(pico) => filtrado.cambiar({ pico })}
        />
      </div>
      <ul className="flota__lista" tabIndex={-1} aria-label="Vehículos">
        {vehiculos.map((v) => (
          <Fila
            key={v.id}
            vehiculo={v}
            conSenal={tieneSenal(v, ahora)}
            senal={tieneSenal(v, ahora) ? haceCuanto(v.ts, ahora) : 'Sin señal'}
            restringido={restringidosHoy.has(v.id)}
            nueva={nuevas.has(v.id)}
            onVerDetalle={onVerDetalle}
          />
        ))}
        {vehiculos.length === 0 && (
          <li className="flota__vacio">
            <SinResultados
              // El texto recién tecleado todavía no está en la dirección.
              filtrado={filtrado.hayFiltros || filtrado.texto !== ''}
              alLimpiar={filtrado.limpiar}
              sinCoincidencias="Ningún vehículo coincide"
            >
              <p className="muted">No hay vehículos con posición.</p>
            </SinResultados>
          </li>
        )}
      </ul>
    </aside>
  )
}
