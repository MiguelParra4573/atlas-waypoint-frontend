import { useId, useState } from 'react'
import { Link } from 'react-router'
import { enumerar, textoFranjas } from '../../shared/picoYPlaca'
import type { AvisoPicoYPlaca } from './picoYPlacaApi'

/** Lo que interesa de la consulta de un día. */
export interface ConsultaDeAviso {
  data: AvisoPicoYPlaca | undefined
  isError: boolean
}

function motivo(aviso: AvisoPicoYPlaca, cuando: string): string {
  switch (aviso.reason) {
    case 'HOLIDAY':
      return `Feriado: ${aviso.holidayName}`
    case 'SUSPENSION':
      return `Suspensión: ${aviso.holidayName}`
    default:
      return `Sin restricción ${cuando}`
  }
}

function Restriccion({ aviso, cuando }: { aviso: AvisoPicoYPlaca; cuando: string }) {
  const [abierta, setAbierta] = useState(false)
  const idPlacas = useId()
  const total = aviso.vehicles.length
  const vehiculos = `${total} ${total === 1 ? 'vehículo' : 'vehículos'}`

  return (
    <>
      <span>
        {aviso.digits.length === 1 ? 'Dígito' : 'Dígitos'} {enumerar(aviso.digits)} ·{' '}
        <span className="num">{textoFranjas(aviso.timeRanges)}</span>
      </span>
      {total === 0 ? (
        <span className="muted">Ningún vehículo</span>
      ) : (
        <button
          type="button"
          className="pico__ver"
          aria-expanded={abierta}
          aria-controls={idPlacas}
          aria-label={`${vehiculos} con pico y placa ${cuando}`}
          onClick={() => setAbierta(!abierta)}
        >
          {vehiculos}
          <span className="i i-down" aria-hidden="true" />
        </button>
      )}
      {abierta && total > 0 && (
        <ul id={idPlacas} className="pico__placas" aria-label={`Placas con pico y placa ${cuando}`}>
          {aviso.vehicles.map((v) => (
            <li key={v.id}>
              <Link to={`/vehiculos/${v.id}`} className="mono">
                {v.plate}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Dia({ titulo, consulta }: { titulo: 'Hoy' | 'Mañana'; consulta: ConsultaDeAviso }) {
  const cuando = titulo.toLowerCase()
  const aviso = consulta.data
  return (
    <div className="pico__dia" role="group" aria-label={titulo}>
      <strong>{titulo}</strong>
      {!aviso ? (
        <span className="muted">{consulta.isError ? 'No se pudo consultar' : 'Consultando…'}</span>
      ) : aviso.applies ? (
        // La clave cierra la lista al cambiar de fecha.
        <Restriccion key={aviso.date} aviso={aviso} cuando={cuando} />
      ) : (
        <span className="muted">{motivo(aviso, cuando)}</span>
      )}
    </div>
  )
}

/**
 * Franja compacta sobre el mapa con el pico y placa de hoy y mañana. Con la regla apagada no
 * ocupa sitio; si la consulta falla lo dice sin estorbar al resto de la torre.
 */
export function ResumenPicoYPlaca({
  hoy,
  manana,
}: {
  hoy: ConsultaDeAviso
  manana: ConsultaDeAviso
}) {
  const conocido = hoy.data ?? manana.data
  if (conocido ? !conocido.enabled : !(hoy.isError || manana.isError)) return null
  return (
    <section className="pico" aria-label="Pico y placa">
      <h2 className="a-cap">Pico y placa</h2>
      <Dia titulo="Hoy" consulta={hoy} />
      <Dia titulo="Mañana" consulta={manana} />
    </section>
  )
}
