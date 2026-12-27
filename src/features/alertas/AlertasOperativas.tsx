import { memo, useEffect, useRef, useState } from 'react'
import { Boton } from '../../shared/ui/Boton'
import { tonoSeveridad } from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { useEnUso } from '../../shared/ui/useEnUso'
import { aVehicleAlert } from '../flota/eventosCache'
import { haceCuanto } from '../flota/listaFlota'
import { idDeAlerta, useSeleccionStore } from '../flota/seleccionStore'
import { explicarAlerta } from './explicarAlerta'
import type { AlertaOperativa, ResumenOperativo } from './operativas'
import { useAlertasEnPanel, type FilaPanel } from './useAlertasEnPanel'
import './alertas.css'

const SIN_PENDIENTES: AlertaOperativa[] = []
/** Dónde estar significa «estoy usando la lista». */
const ZONA = '.alertas__lista, .op__nuevas'

const CLASES_FASE: Record<NonNullable<FilaPanel['fase']>, string> = {
  nueva: 'op__fila op__fila--resaltada op__fila--entra',
  bloque: 'op__fila op__fila--resaltada',
  saliendo: 'op__fila op__fila--sale',
  atendida: 'op__fila op__fila--atendida',
}

const Item = memo(function Item({ alerta, placa, ahora, fase }: FilaPanel & { ahora: number }) {
  const elegida = useSeleccionStore((s) => idDeAlerta(s.fijado?.alerta) === alerta.id)
  const senalar = useSeleccionStore((s) => s.senalar)
  const ubicar = useSeleccionStore((s) => s.ubicar)
  const regla = alerta.ruleName && alerta.ruleName !== alerta.zoneName ? alerta.ruleName : null
  return (
    <li className={fase ? CLASES_FASE[fase] : 'op__fila'} inert={fase === 'saliendo'}>
      <button
        data-alerta={alerta.id}
        type="button"
        className={`op__item is-${tonoSeveridad(alerta.severity)}`}
        aria-current={elegida || undefined}
        onClick={() => ubicar(alerta.vehicleId, aVehicleAlert(alerta))}
        onMouseEnter={() => senalar(alerta.vehicleId)}
        onMouseLeave={() => senalar(null)}
        onFocus={() => senalar(alerta.vehicleId)}
        onBlur={() => senalar(null)}
      >
        <span className="op__linea">
          <span className="a-placa">{placa}</span>
          <Severidad valor={alerta.severity} />
        </span>
        <span>
          {explicarAlerta(alerta, ahora)}
          {regla && ` · Regla «${regla}»`}
          {' · '}
          <span className="muted">{haceCuanto(alerta.triggeredAt ?? '', ahora, 'sin fecha')}</span>
          {fase === 'atendida' && <span className="muted"> · Ya atendida</span>}
        </span>
      </button>
    </li>
  )
})

interface Props {
  /** `null` mientras no hay respuesta. */
  resumen: ResumenOperativo | null
  error: Error | null
  /** Cuántas alertas abiertas se pudieron mirar, si no fueron todas. */
  soloRecientes: number | null
  ahora: number
  /** Ya se vio la carga inicial: desde ahí, las alertas que cambian se animan. */
  enVivo: boolean
  contraido: boolean
  onAlternar: () => void
}

/**
 * Panel de la torre: lo que está sin atender, y pulsarlo lleva al vehículo en el mapa. Memorizado:
 * la torre se repinta con cada posición y esto no depende de ellas.
 */
export const AlertasOperativas = memo(function AlertasOperativas({
  resumen,
  error,
  soloRecientes,
  ahora,
  enVivo,
  contraido,
  onAlternar,
}: Props) {
  const pendientes = resumen?.pendientes ?? SIN_PENDIENTES
  const seccion = useRef<HTMLElement>(null)
  const uso = useEnUso(ZONA)
  const { filas, porAplicar, aplicar } = useAlertasEnPanel(pendientes, {
    enVivo,
    enUso: !contraido && uso.enUso,
  })
  // Plegar y desplegar se nota; la primera vez que se pinta, no.
  const [alternado, setAlternado] = useState(false)
  const porEnfocar = useRef<string | null>(null)

  // El botón «N nuevas» desaparece al usarlo: el foco pasa a la primera de ellas.
  useEffect(() => {
    if (!porEnfocar.current) return
    const destino = porEnfocar.current
    porEnfocar.current = null
    seccion.current?.querySelector<HTMLElement>(`[data-alerta="${destino}"]`)?.focus()
  })

  function alternar() {
    uso.soltar()
    setAlternado(true)
    onAlternar()
  }

  function verNuevas() {
    porEnfocar.current = porAplicar[0]?.alerta.id ?? null
    aplicar()
  }

  return (
    <section
      ref={seccion}
      className={`alertas op${contraido ? ' op--contraido' : ''}${alternado ? ' op--alternado' : ''}`}
      aria-label="Alertas operativas"
      {...uso.teclado}
    >
      <header className="op__cab">
        <h2 className="a-h2">Alertas operativas</h2>
        {contraido && resumen && (
          <span className="alertas__cuenta num">
            {pendientes.length}
            <span className="sr"> sin reconocer</span>
          </span>
        )}
        {/* En la cabecera, de alto fijo: avisar no mueve la lista. */}
        <span aria-live="polite">
          {!contraido && porAplicar.length > 0 && (
            <button type="button" className="a-chip op__nuevas" onClick={verNuevas}>
              {porAplicar.length} {porAplicar.length === 1 ? 'nueva' : 'nuevas'}
            </button>
          )}
        </span>
        <Boton
          icono={contraido ? 'abrirPanel' : 'contraerPanel'}
          className="op__plegar"
          aria-label={contraido ? 'Mostrar alertas' : 'Ocultar alertas'}
          aria-expanded={!contraido}
          onClick={alternar}
        />
      </header>
      {!contraido && (
        <>
          <div className="alertas__aviso">
            {!resumen && !error && <p className="muted">Cargando alertas…</p>}
            {error && <p role="alert">{error.message}</p>}
            {resumen && filas.length === 0 && (
              <p className="muted">No hay alertas sin reconocer.</p>
            )}
          </div>
          {filas.length > 0 && (
            <ul className="alertas__lista" {...uso.puntero}>
              {filas.map((p) => (
                <Item key={p.alerta.id} {...p} ahora={ahora} />
              ))}
            </ul>
          )}
          {soloRecientes !== null && (
            <p className="op__nota muted">
              Aquí se revisan las {soloRecientes} alertas abiertas más recientes; las anteriores
              están en la pantalla Alertas.
            </p>
          )}
          {resumen && resumen.sinPosicion > 0 && (
            <p className="op__nota muted">
              {resumen.sinPosicion === 1
                ? 'Además hay 1 alerta de un vehículo sin posición en el mapa: revísala'
                : `Además hay ${resumen.sinPosicion} alertas de vehículos sin posición en el mapa: revísalas`}{' '}
              en la pantalla Alertas.
            </p>
          )}
        </>
      )}
    </section>
  )
})
