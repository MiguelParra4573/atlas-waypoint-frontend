import type { EstadoSenal } from './gpsApi'
import { haceCuanto, rechazoVigente, textoRechazo } from './textos'
import './gps.css'

/** «Última señal» de una fila, con el aviso del rechazo que la supera en el tiempo. */
export function CeldaSenal({ estado, ahora }: { estado: EstadoSenal; ahora: number }) {
  const rechazo = rechazoVigente(estado)
  return (
    <span className="gps__senal">
      <span>{estado.lastSignal ? haceCuanto(estado.lastSignal.receivedAt, ahora) : 'Nunca'}</span>
      {rechazo && (
        <span className="gps__senal-aviso">
          Rechazado {haceCuanto(rechazo.at, ahora)}: {textoRechazo(rechazo.reason).corto}
        </span>
      )}
    </span>
  )
}
