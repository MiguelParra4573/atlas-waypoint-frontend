import type { ReactNode } from 'react'
import { urlTraccar } from './gpsApi'
import '../acceso/acceso.css'

export interface Conexion {
  imei: string
  token: string
}

interface Props {
  conexion: Conexion
  onCopiar: (etiqueta: string, texto: string) => void
  onCerrar: () => void
}

function Dato({
  etiqueta,
  valor,
  onCopiar,
}: {
  etiqueta: string
  valor: string
  onCopiar: Props['onCopiar']
}): ReactNode {
  return (
    <div>
      <span>{etiqueta}</span>
      <div>
        <code className="acc__temporal-clave">{valor}</code>
      </div>
      <button
        type="button"
        className="a-btn a-btn--secondary a-btn--sm"
        onClick={() => onCopiar(etiqueta, valor)}
      >
        Copiar {etiqueta.toLowerCase()}
      </button>
    </div>
  )
}

/** Aviso de una sola vez con lo que el celular necesita; el token no se guarda en ningún otro sitio. */
export function ConexionDispositivo({ conexion, onCopiar, onCerrar }: Props) {
  return (
    <section className="acc__temporal" role="status" aria-label="Conectar dispositivo">
      <strong>Conectar el dispositivo {conexion.imei}</strong>
      <Dato etiqueta="Identificador" valor={conexion.imei} onCopiar={onCopiar} />
      <Dato etiqueta="URL del servidor" valor={urlTraccar(conexion.token)} onCopiar={onCopiar} />
      <p>
        <strong>Celular:</strong>
      </p>
      <ol>
        <li>Instala Traccar Client (Android o iOS).</li>
        <li>Pega el Identificador y la URL del servidor.</li>
        <li>Frecuencia: 5 segundos. Precisión: alta.</li>
        <li>Inicia el servicio.</li>
      </ol>
      <p>
        Este token no se vuelve a mostrar. Si lo regeneras, el celular anterior queda desconectado.
      </p>
      <p>
        GPS de hardware: se conectan por la pasarela Traccar con este mismo IMEI (ver el manual).
      </p>
      <div className="acc__temporal-acciones">
        <button type="button" className="a-btn a-btn--secondary" onClick={onCerrar}>
          Cerrar aviso
        </button>
      </div>
    </section>
  )
}
