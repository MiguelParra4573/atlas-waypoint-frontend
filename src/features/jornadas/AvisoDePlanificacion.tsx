import { useId, useState } from 'react'
import { Link } from 'react-router'
import { hoyEnQuito } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { EtiquetaDeEstado } from '../../shared/ui/EtiquetaDeEstado'
import { useTienePermiso } from '../auth/sessionStore'
import './avisoDePlanificacion.css'
import { leerOculto, ocultarPorHoy, sigueOculto, type Pendientes } from './avisoOculto'
import { diaLargo } from './dias'
import { useAvisos } from './jornadasQueries'
import { PANTALLAS_DE_JORNADA } from './pantallas'
import { problemasDe } from './problemas'
import type { AvisoDelDia, AvisosDeJornada, ProblemaJornada, RutaPendiente } from './types'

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

interface PorRevisar {
  ruta: RutaPendiente
  fecha: string
  /** Sin problemas, la ruta está en borrador. */
  problemas?: string
}

const porRevisar = (dias: AvisoDelDia[]): PorRevisar[] =>
  dias.flatMap((d) => [
    ...d.workdaysWithIssues.map((r) => ({
      ruta: r,
      fecha: d.date,
      problemas: enPalabras(r.issues),
    })),
    ...d.draftWorkdays.map((r) => ({ ruta: r, fecha: d.date })),
  ])

function Rutas({ rutas, conFecha }: { rutas: PorRevisar[]; conFecha: boolean }) {
  return (
    <section>
      <h2>Rutas por revisar</h2>
      <ul>
        {rutas.map(({ ruta, fecha, problemas }) => (
          <li key={ruta.id}>
            <Link to={`/jornadas/${ruta.id}`}>{ruta.plate}</Link>
            <span className="aviso-plan__dato">
              {conFecha ? `${diaLargo(fecha)} · ${ruta.centerName}` : ruta.centerName}
            </span>
            {problemas ? (
              <span className="a-badge is-er">{problemas}</span>
            ) : (
              <EtiquetaDeEstado catalogo="jornada" codigo="DRAFT" />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Paquetes({ paquetes }: { paquetes: AvisosDeJornada['unscheduledPackages'] }) {
  return (
    <section>
      <h2>Paquetes sin ruta</h2>
      <ul>
        {paquetes.map((p) => (
          <li key={p.deliveryId}>
            <strong>{p.code}</strong>
            <span className="aviso-plan__dato">{p.recipient}</span>
            <span className={`a-badge ${p.reason === 'FREE' ? 'is-ne' : 'is-wa'}`}>
              {p.reason === 'FREE' ? 'Por asignar' : 'No entregado'}
            </span>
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
  const rutas = porRevisar(dias)
  // De los vehículos sin ruta basta la cifra: nombrar media flota no ayuda a decidir.
  const hayDetalle = rutas.length + paquetes.length > 0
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
          {hayDetalle && (
            <Boton
              icono="desplegar"
              tamano="sm"
              aria-expanded={abierto}
              aria-controls={idDetalle}
              onClick={() => setAbierto(!abierto)}
            >
              Ver detalle
            </Boton>
          )}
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
      <div id={idDetalle} className="aviso-plan__detalle" hidden={!(abierto && hayDetalle)}>
        {abierto && (
          <>
            {rutas.length > 0 && <Rutas rutas={rutas} conFecha={dias.length > 1} />}
            {paquetes.length > 0 && <Paquetes paquetes={paquetes} />}
          </>
        )}
      </div>
    </div>
  )
}
