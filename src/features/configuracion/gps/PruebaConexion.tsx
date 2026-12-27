import { fechaHoraLarga } from '../../../shared/tiempo'
import { MapaLectura } from './MapaLectura'
import { textoRechazo } from './textos'
import { usePruebaConexion, type Prueba } from './usePruebaConexion'
import { Boton } from '../../../shared/ui/Boton'

interface Props {
  dispositivoId: string
  tipo: 'celular' | 'gps'
}

const REVISAR = {
  celular: [
    'La app está iniciada y tiene permiso de ubicación.',
    'El identificador y la URL del servidor están copiados completos.',
    'El celular tiene internet y puede llegar a esa dirección.',
    'El celular está a cielo abierto o cerca de una ventana.',
  ],
  gps: [
    'El chip tiene datos activos y el APN de la operadora es correcto.',
    'El servidor, el puerto y el protocolo TCP coinciden con los de esta ventana.',
    'El equipo se reinició después de guardar.',
    'El IMEI del equipo es el de este dispositivo.',
    'El equipo tiene corriente y está a cielo abierto.',
  ],
}

function mensaje(prueba: Prueba) {
  switch (prueba.estado) {
    case 'inicial':
      return null
    case 'esperando':
      return (
        <>
          <p>
            <strong>Esperando el primer dato…</strong> Puede tardar hasta 5 minutos.
          </p>
          {prueba.sinRed && <p>Se perdió la conexión un momento; seguimos intentando.</p>}
        </>
      )
    case 'recibido': {
      const { senal, lectura } = prueba
      return (
        <>
          <p>
            <strong>Conectado: llegó el primer dato.</strong>
          </p>
          <p>Recibido: {fechaHoraLarga(senal.receivedAt)}</p>
          {lectura && (
            <p>
              Velocidad: {Math.round(lectura.speedKmh)} km/h. Precisión:{' '}
              {lectura.accuracyM === null
                ? 'no informada'
                : `${Math.round(lectura.accuracyM)} metros`}
              . Ubicación: {lectura.lat.toFixed(5)}, {lectura.lon.toFixed(5)}.
            </p>
          )}
        </>
      )
    }
    case 'rechazado': {
      const texto = textoRechazo(prueba.rechazo.reason)
      return (
        <>
          <p>
            <strong>{texto.que}</strong>
          </p>
          <p>{texto.como}</p>
        </>
      )
    }
    case 'agotado':
      return (
        <p>
          <strong>No llegó ningún dato en 5 minutos.</strong>
        </p>
      )
    case 'error':
      return <p>{prueba.mensaje}</p>
  }
}

export function PruebaConexion({ dispositivoId, tipo }: Props) {
  const { prueba, probar } = usePruebaConexion(dispositivoId)
  const terminada = prueba.estado !== 'inicial' && prueba.estado !== 'esperando'
  return (
    <section className="gps__prueba">
      {prueba.estado !== 'esperando' && (
        <Boton icono="conectar" variante="primaria" onClick={probar}>
          {terminada ? 'Repetir la prueba' : 'Probar conexión'}
        </Boton>
      )}
      {/* Siempre montada: así el lector de pantalla anuncia cada cambio. */}
      <div role="status" aria-label="Prueba de conexión">
        {mensaje(prueba)}
      </div>
      {prueba.estado === 'agotado' && (
        <>
          <p>Revisa:</p>
          <ul className="gps__lista">
            {REVISAR[tipo].map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      )}
      {prueba.estado === 'recibido' && prueba.lectura && (
        <MapaLectura lat={prueba.lectura.lat} lon={prueba.lectura.lon} />
      )}
    </section>
  )
}
