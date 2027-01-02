import { useState } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { FormModal } from '../../../shared/ui/FormModal'
import {
  leerNumero,
  useErroresEnLinea,
  validarLatitud,
  validarLongitud,
} from '../../../shared/validacion'
import { CamposCoordenadas } from '../../configuracion/CamposCoordenadas'
import { BuscadorDeLugares } from '../../configuracion/lugares/BuscadorDeLugares'
import type { Lugar as LugarDelMapa } from '../../configuracion/lugares/lugaresApi'
import { useLugarElegido } from '../../configuracion/lugares/useLugarElegido'
import { MapaPuntos } from '../../configuracion/puntos-de-entrega/MapaPuntos'
import type { Lugar } from './planificarApi'
import './planificar.css'
import type { Fila } from './revision'

interface Props {
  /** Línea sobre el título: de qué fila o paquete es la dirección. */
  seccion: string
  /** Una fila de la revisión lo cumple tal cual. */
  fila: Pick<Fila, 'lugar' | 'candidatos'> & {
    valores: Pick<Fila['valores'], 'address' | 'recipient'>
  }
  /** Cuántos quedan en el punto, contando el de esta fila. */
  paquetes: number
  onCerrar: () => void
  onConfirmar: (lugar: Lugar) => void
}

const RADIO_MARCA = 100

/** Un candidato solo sirve para acercar el mapa: se mira como una dirección puntual. */
const aMirar = ({ lat, lon, text }: Lugar): LugarDelMapa => ({
  id: text,
  name: text,
  kind: 'ADDRESS',
  sector: null,
  lat,
  lon,
  bounds: { minLat: lat, minLon: lon, maxLat: lat, maxLon: lon },
})

/** Marcar en el mapa dónde queda la dirección de una fila (P23, etapa 2). */
export function MarcarEnMapa({ seccion, fila, paquetes, onCerrar, onConfirmar }: Props) {
  const { lugar, candidatos, valores } = fila
  const [lat, setLat] = useState(lugar ? lugar.lat.toFixed(6) : '')
  const [lon, setLon] = useState(lugar ? lugar.lon.toFixed(6) : '')
  const [buscado, setBuscado] = useLugarElegido()
  const [mirado, mirar] = useLugarElegido()
  const v = useErroresEnLinea({ lat: validarLatitud(lat), lon: validarLongitud(lon) })

  function ponerPunto(la: number, lo: number) {
    setLat(la.toFixed(6))
    setLon(lo.toFixed(6))
    // Un clic fuera de Ecuador se explica de una vez, sin esperar a pasar por los campos.
    v.tocar('lat')
    v.tocar('lon')
  }

  const latN = leerNumero(lat)
  const lonN = leerNumero(lon)
  const inicio = lugar ?? candidatos[0]

  return (
    <FormModal
      abierto
      seccion={seccion}
      titulo="Marcar en el mapa"
      textoGuardar="Confirmar punto"
      iconoGuardar="confirmar"
      guardarDeshabilitado={v.invalido}
      onCerrar={onCerrar}
      onGuardar={() => {
        if (latN === null || lonN === null) return
        onConfirmar({
          lat: Number(latN.toFixed(6)),
          lon: Number(lonN.toFixed(6)),
          text: valores.address,
        })
      }}
    >
      <div className="plan__destino">
        <p>
          <strong>{valores.address}</strong>
        </p>
        {valores.recipient && <p className="muted">Para {valores.recipient}</p>}
        {paquetes > 1 && <p>Vale para los {paquetes} paquetes con esta dirección</p>}
      </div>
      {candidatos.length > 0 && (
        <ul className="plan__lugares" aria-label="Acercar el mapa a una sugerencia">
          {candidatos.map((c) => (
            <li key={`${c.lat},${c.lon},${c.text}`}>
              <Boton icono="verEnMapa" className="plan__lugar" onClick={() => mirar(aMirar(c))}>
                {c.text}
              </Boton>
            </li>
          ))}
        </ul>
      )}
      <BuscadorDeLugares
        elegido={buscado}
        alElegir={(l) => {
          setBuscado(l)
          mirar(l)
        }}
        alUsarPunto={ponerPunto}
      />
      <p className="a-field__ayuda">Haz clic en el mapa para marcar el punto.</p>
      <MapaPuntos
        puntos={[]}
        elegido={
          latN !== null && lonN !== null ? { lat: latN, lon: lonN, radiusM: RADIO_MARCA } : null
        }
        onElegir={ponerPunto}
        centro={inicio ? [inicio.lat, inicio.lon] : undefined}
        buscado={mirado}
        alto={240}
      />
      <CamposCoordenadas lat={lat} lon={lon} onLat={setLat} onLon={setLon} errores={v} />
    </FormModal>
  )
}
