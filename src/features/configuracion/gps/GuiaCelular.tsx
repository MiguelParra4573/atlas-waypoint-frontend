import { API_URL } from '../../../shared/api/config'
import { Dato } from './Dato'
import { esDireccionLocal, urlTraccar } from './gpsApi'
import { Boton } from '../../../shared/ui/Boton'

interface Props {
  imei: string
  /** Dirección pública para celulares; vacía si no se configuró. */
  base: string
  token: string | null
  yaTenia: boolean
  generando: boolean
  error: string | null
  onGenerar: () => void
  onCopiar: (etiqueta: string, texto: string) => void
}

export function GuiaCelular(p: Props) {
  const local = esDireccionLocal(p.base || API_URL)
  return (
    <>
      {local && (
        <p className="gps__aviso">
          La dirección apunta a esta misma computadora (localhost): un teléfono no puede alcanzarla.
          Pide a quien administra el sistema que configure una dirección pública.
        </p>
      )}
      {p.error && <p role="alert">{p.error}</p>}
      {p.generando && <p role="status">Creando la dirección…</p>}
      {!p.token && !p.generando && (
        <div>
          {p.yaTenia && (
            <p>
              Este dispositivo ya tiene una dirección y no se puede volver a ver. Si creas una
              nueva, el celular que usaba la anterior queda desconectado.
            </p>
          )}
          <Boton icono="crear" onClick={p.onGenerar}>
            {p.yaTenia ? 'Crear una dirección nueva' : 'Crear la dirección'}
          </Boton>
        </div>
      )}
      {p.token && (
        <>
          <Dato etiqueta="Identificador" valor={p.imei} onCopiar={p.onCopiar} />
          <Dato
            etiqueta="URL del servidor"
            valor={urlTraccar(p.token, p.base)}
            onCopiar={p.onCopiar}
          />
          <p className="gps__aviso">
            Esta dirección no se vuelve a mostrar: cópiala antes de cerrar la ventana.
          </p>
        </>
      )}
      <ol className="gps__lista">
        <li>Instala Traccar Client (Android o iOS).</li>
        <li>Escribe el identificador de este dispositivo.</li>
        <li>
          La app trae un servidor puesto: bórralo y reemplázalo por la URL del servidor de arriba.
        </li>
        <li>Frecuencia: 5 segundos. Precisión: alta.</li>
        <li>Inicia el servicio y permite el acceso a la ubicación.</li>
      </ol>
    </>
  )
}
