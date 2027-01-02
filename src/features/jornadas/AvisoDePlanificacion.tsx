import { useId, useState } from 'react'
import { Link } from 'react-router'
import { hoyEnQuito } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { useTienePermiso } from '../auth/sessionStore'
import './avisoDePlanificacion.css'
import { leerOculto, ocultarPorHoy, sigueOculto, type Pendientes } from './avisoOculto'
import { diaLargo } from './dias'
import { useAvisos } from './jornadasQueries'
import { PANTALLAS_DE_JORNADA } from './pantallas'
import { problemasDe } from './problemas'
import type { AvisoDelDia, AvisosDeJornada, ProblemaJornada, RutaPendiente } from './types'

const PLACAS_A_LA_VISTA = 12

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

const conAlgo = (d: AvisoDelDia) =>
  d.draftWorkdays.length + d.workdaysWithIssues.length + d.vehiclesWithoutRoute.length > 0

function contar(dias: AvisoDelDia[], paquetes: number): Pendientes {
  const sumar = (de: (d: AvisoDelDia) => unknown[]) => dias.reduce((n, d) => n + de(d).length, 0)
  return {
    fechas: dias.map((d) => d.date),
    borradores: sumar((d) => d.draftWorkdays),
    conProblemas: sumar((d) => d.workdaysWithIssues),
    sinRuta: sumar((d) => d.vehiclesWithoutRoute),
    paquetes,
  }
}

function enUnaLinea({ fechas, borradores, conProblemas, sinRuta, paquetes }: Pendientes): string {
  const partes = [
    borradores > 0 && cuantos(borradores, 'ruta en borrador', 'rutas en borrador'),
    conProblemas > 0 &&
      (borradores > 0
        ? `${conProblemas} con problemas`
        : cuantos(conProblemas, 'ruta con problemas', 'rutas con problemas')),
    sinRuta > 0 && cuantos(sinRuta, 'vehículo sin ruta', 'vehículos sin ruta'),
    paquetes > 0 && cuantos(paquetes, 'paquete sin ruta', 'paquetes sin ruta'),
  ]
  const cuando = fechas.length ? `Para el ${fechas.map(diaLargo).join(' y el ')}` : 'Por planificar'
  return `${cuando}: ${partes.filter(Boolean).join(' · ')}`
}

/** El aviso solo trae los códigos: sin cifras, cada problema se dice en general. */
const enPalabras = (issues: ProblemaJornada[]) =>
  problemasDe({
    issues,
    totalKg: 0,
    routeStatus: 'READY',
    overtimeMinutes: 0,
    vehicle: { capacityKg: null },
  })
    .map((p) => p.texto)
    .join(', ')

function Ruta({ ruta, nota }: { ruta: RutaPendiente; nota?: string }) {
  return (
    <li>
      <Link to={`/jornadas/${ruta.id}`}>{ruta.plate}</Link> · {ruta.centerName}
      {nota && ` · ${nota}`}
    </li>
  )
}

function SinRuta({ vehiculos }: { vehiculos: AvisoDelDia['vehiclesWithoutRoute'] }) {
  const [todos, setTodos] = useState(false)
  const visibles = todos ? vehiculos : vehiculos.slice(0, PLACAS_A_LA_VISTA)
  return (
    <>
      <h3>Vehículos sin ruta</h3>
      <ul className="aviso-plan__placas">
        {visibles.map((v) => (
          <li key={v.id}>{v.plate}</li>
        ))}
      </ul>
      {visibles.length < vehiculos.length && (
        <Boton icono="desplegar" tamano="sm" onClick={() => setTodos(true)}>
          Ver los {vehiculos.length}
        </Boton>
      )}
    </>
  )
}

function Dia({ dia, conFecha }: { dia: AvisoDelDia; conFecha: boolean }) {
  return (
    <section>
      {conFecha && <h2>{diaLargo(dia.date)}</h2>}
      {dia.draftWorkdays.length > 0 && (
        <>
          <h3>Rutas en borrador</h3>
          <ul>
            {dia.draftWorkdays.map((r) => (
              <Ruta key={r.id} ruta={r} />
            ))}
          </ul>
        </>
      )}
      {dia.workdaysWithIssues.length > 0 && (
        <>
          <h3>Rutas con problemas</h3>
          <ul>
            {dia.workdaysWithIssues.map((r) => (
              <Ruta key={r.id} ruta={r} nota={enPalabras(r.issues)} />
            ))}
          </ul>
        </>
      )}
      {dia.vehiclesWithoutRoute.length > 0 && <SinRuta vehiculos={dia.vehiclesWithoutRoute} />}
    </section>
  )
}

function Paquetes({ paquetes }: { paquetes: AvisosDeJornada['unscheduledPackages'] }) {
  return (
    <section>
      <h3>Paquetes sin ruta</h3>
      <ul>
        {paquetes.map((p) => (
          <li key={p.deliveryId}>
            {p.code} · {p.recipient} · {p.reason === 'FREE' ? 'Sin ruta' : 'No entregado'}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Lo que falta planificar, en una línea. Con `flotante` el detalle va por encima de lo que sigue,
 * sin empujarlo.
 */
export function AvisoDePlanificacion({ flotante = false }: { flotante?: boolean }) {
  const { data, isError } = useAvisos(useTienePermiso('VER_OPERACION'))
  const puedePlanificar = useTienePermiso('GESTIONAR_ENTREGAS')
  const [abierto, setAbierto] = useState(false)
  const [oculto, setOculto] = useState(leerOculto)
  const idDetalle = useId()

  if (!data || isError) return null
  const dias = data.notices.filter(conAlgo)
  const paquetes = data.unscheduledPackages
  if (dias.length === 0 && paquetes.length === 0) return null
  const pendientes = contar(dias, paquetes.length)
  const hoy = hoyEnQuito()
  if (sigueOculto(oculto, hoy, pendientes)) return null

  const ocultar = () => {
    ocultarPorHoy(hoy, pendientes)
    setOculto({ dia: hoy, ...pendientes })
    setAbierto(false)
  }

  return (
    <div className={`aviso-plan${flotante ? ' aviso-plan--flotante' : ''}`}>
      <div className="aviso-plan__linea">
        <span className="i i-alert" aria-hidden="true" />
        <p role="status">{enUnaLinea(pendientes)}</p>
        <div className="aviso-plan__acciones">
          <Boton
            icono="desplegar"
            tamano="sm"
            aria-expanded={abierto}
            aria-controls={idDetalle}
            onClick={() => setAbierto(!abierto)}
          >
            Ver detalle
          </Boton>
          {/* Jornadas ya tiene su «Planificar» en la cabecera. */}
          {flotante && puedePlanificar && PANTALLAS_DE_JORNADA.planificar && (
            <EnlaceInterno a="/jornadas/planificar" icono="crear" tamano="sm">
              Planificar
            </EnlaceInterno>
          )}
          <Boton icono="cancelar" tamano="sm" aria-label="Ocultar hasta mañana" onClick={ocultar}>
            Ocultar
          </Boton>
        </div>
      </div>
      <div id={idDetalle} className="aviso-plan__detalle" hidden={!abierto}>
        {abierto && (
          <>
            {dias.map((d) => (
              <Dia key={d.date} dia={d} conFecha={dias.length > 1} />
            ))}
            {paquetes.length > 0 && <Paquetes paquetes={paquetes} />}
          </>
        )}
      </div>
    </div>
  )
}
