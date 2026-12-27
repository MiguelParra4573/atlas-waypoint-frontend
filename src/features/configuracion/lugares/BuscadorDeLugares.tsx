import { useMemo, type KeyboardEvent } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { Combobox, type Opcion } from '../../../shared/ui/Combobox'
import { etiquetaClaseDeLugar } from '../../../shared/ui/etiquetas'
import { Field } from '../../../shared/ui/Field'
import { useTieneAlgunPermiso } from '../../auth/sessionStore'
import {
  buscarLugares,
  esPuntual,
  LETRAS_MAXIMAS,
  LETRAS_MINIMAS,
  mensajeDeFallo,
  type Lugar,
} from './lugaresApi'
import type { LugarElegido } from './useLugarElegido'
import './lugares.css'

type OpcionDeLugar = Opcion & { lugar: Lugar }

const opcionDe = (lugar: Lugar): OpcionDeLugar => ({
  valor: lugar.id,
  etiqueta: lugar.name,
  detalle: [etiquetaClaseDeLugar(lugar.kind), lugar.sector].filter(Boolean).join(' · '),
  lugar,
})

const buscar = async (texto: string, signal: AbortSignal) =>
  (await buscarLugares(texto, signal)).map(opcionDe)

/** La ventana que lo contiene es un formulario: Enter aquí no la envía. */
function noEnviar(e: KeyboardEvent) {
  if (e.key === 'Enter' && (e.target as Element).tagName === 'INPUT') e.preventDefault()
}

interface Props {
  elegido: LugarElegido | null
  alElegir: (lugar: Lugar | null) => void
  /** Solo donde se elige un punto: lo ofrece para cruces, direcciones y sitios. */
  alUsarPunto?: ((lat: number, lon: number) => void) | undefined
}

/**
 * Buscar un barrio, una calle o una dirección para acercar el mapa. Va encima del mapa, nunca
 * dentro: un clic sobre el mapa marcaría un punto. Elegir un lugar no marca nada.
 */
export function BuscadorDeLugares({ elegido, alElegir, alUsarPunto }: Props) {
  const permitido = useTieneAlgunPermiso(['GESTIONAR_GEOCERCAS', 'GESTIONAR_ENTREGAS'])
  const valor = useMemo(() => elegido && opcionDe(elegido.lugar), [elegido])
  if (!permitido) return null
  const lugar = elegido?.lugar
  return (
    <div className="lugares" onKeyDown={noEnviar}>
      <Field etiqueta="Buscar un lugar en el mapa">
        {(campo) => (
          <Combobox<OpcionDeLugar>
            {...campo}
            buscar={buscar}
            minimoLetras={LETRAS_MINIMAS}
            largoMaximo={LETRAS_MAXIMAS}
            valor={valor}
            alCambiar={(o) => alElegir(o?.lugar ?? null)}
            placeholder="Barrio, calle, cruce o dirección"
            textoVacio="Sin resultados. Prueba con el nombre del barrio o de la calle."
            mensajeDeFallo={mensajeDeFallo}
          />
        )}
      </Field>
      <div className="lugares__pie">
        <a
          className="lugares__atribucion"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © colaboradores de OpenStreetMap
        </a>
        {alUsarPunto && lugar && esPuntual(lugar) && (
          <Boton icono="usarPunto" tamano="alto" onClick={() => alUsarPunto(lugar.lat, lugar.lon)}>
            Usar este punto
          </Boton>
        )}
      </div>
    </div>
  )
}
