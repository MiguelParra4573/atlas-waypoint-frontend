import { useState } from 'react'
import { Field, Select } from '../../../shared/ui/Field'
import { Dato } from './Dato'
import { esDireccionLocal, type GuiaConexion } from './gpsApi'

interface Props {
  imei: string
  gateway: GuiaConexion['gateway']
  onCopiar: (etiqueta: string, texto: string) => void
}

export function GuiaGps({ imei, gateway, onCopiar }: Props) {
  const [codigo, setCodigo] = useState('')
  const marca = gateway.brands.find((m) => m.code === codigo)

  if (!gateway.enabled)
    return (
      <div className="gps__aviso">
        <p>
          <strong>La conexión de GPS físicos todavía no está disponible.</strong>
        </p>
        <p>
          Para quien administra el sistema: falta{' '}
          {gateway.host
            ? 'configurar la clave secreta de la conexión de equipos.'
            : 'definir la dirección pública a la que se conectan los equipos y revisar su clave secreta.'}
        </p>
      </div>
    )

  if (gateway.brands.length === 0)
    return (
      <p className="gps__aviso">
        No hay ninguna marca habilitada. Pide a quien administra el sistema que habilite la de tu
        equipo.
      </p>
    )

  return (
    <>
      <Field etiqueta="Marca del equipo" ayuda="Si no está tu marca, pide que se habilite.">
        {(p) => (
          <Select {...p} value={codigo} onChange={(e) => setCodigo(e.target.value)}>
            <option value="">Elige la marca</option>
            {gateway.brands.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {marca && (
        <>
          {esDireccionLocal(gateway.host) && (
            <p className="gps__aviso">
              El servidor apunta a esta misma computadora (localhost): un equipo GPS no puede
              alcanzarlo. Pide que se configure una dirección pública.
            </p>
          )}
          <Dato etiqueta="Servidor" valor={gateway.host} onCopiar={onCopiar} />
          <Dato etiqueta="Puerto" valor={String(marca.port)} onCopiar={onCopiar} />
          <Dato etiqueta="Protocolo" valor={marca.protocol} onCopiar={onCopiar} />
          <Dato etiqueta="IMEI" nombre="IMEI" valor={imei} onCopiar={onCopiar} />
          <h3 className="a-h3">Pasos para el instalador</h3>
          <ol className="gps__lista">
            <li>Pon en el equipo un chip con plan de datos.</li>
            <li>Configura el APN de la operadora del chip.</li>
            <li>Escribe el servidor y el puerto de arriba.</li>
            <li>Elige el protocolo TCP, como indique el manual del equipo.</li>
            <li>Guarda los cambios y reinicia el equipo.</li>
          </ol>
          <p>
            Cada fabricante configura sus equipos a su manera: usa su programa o su manual para
            saber cómo se hace.
          </p>
          <h3 className="a-h3">Lista de seguridad</h3>
          <ul className="gps__lista">
            <li>Deja configurado un solo servidor.</li>
            <li>Apaga el segundo servidor o el envío duplicado.</li>
            <li>Pon contraseña y números autorizados para los mensajes SMS.</li>
            <li>Activa el cifrado si el modelo lo admite.</li>
            <li>Si el equipo es usado, restablécelo de fábrica antes de configurarlo.</li>
          </ul>
          <p>
            Waypoint no puede comprobar si el equipo envía una copia a otro servidor: revísalo en el
            propio equipo.
          </p>
        </>
      )}
    </>
  )
}
