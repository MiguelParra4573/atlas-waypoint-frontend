import { kmhMostrados, nivelDeVelocidad, PARTE_CERCANA } from '../velocidad'
import { useValorSuave } from './useValorSuave'
import './tacometro.css'

interface Props {
  /** km/h de la última lectura; `null` si el dispositivo no la envió. */
  velocidad: number | null
  /** `false` sin señal: queda gris y avisa que el dato no es de ahora. */
  enVivo: boolean
  /** Límite que rige donde está el vehículo; sin él no hay colores. */
  limite?: number | null | undefined
  /** La geocerca que pone el límite; sin ella es el general. */
  zona?: string | null | undefined
}

const ESCALA_BASE = 120
/** Grados que barre la escala, repartidos a ambos lados de la vertical. */
const BARRIDO = 240
const CENTRO = { x: 100, y: 92 }
const RADIO = 80

/** El tope de la escala: 120, o el múltiplo de 20 que alcance a lo que hay que mostrar. */
function topeDeEscala(...valores: number[]): number {
  return Math.max(ESCALA_BASE, Math.ceil(Math.max(...valores) / 20) * 20)
}

const angulo = (valor: number, tope: number) => -BARRIDO / 2 + (BARRIDO * valor) / tope

function punto(grados: number, radio: number) {
  const rad = (grados * Math.PI) / 180
  return {
    x: +(CENTRO.x + radio * Math.sin(rad)).toFixed(2),
    y: +(CENTRO.y - radio * Math.cos(rad)).toFixed(2),
  }
}

/** El trozo del arco entre dos valores de la escala. */
function arco(desde: number, hasta: number, tope: number): string {
  const inicio = punto(angulo(desde, tope), RADIO)
  const fin = punto(angulo(hasta, tope), RADIO)
  const largo = angulo(hasta, tope) - angulo(desde, tope) > 180 ? 1 : 0
  return `M ${inicio.x} ${inicio.y} A ${RADIO} ${RADIO} 0 ${largo} 1 ${fin.x} ${fin.y}`
}

/** Verde hasta cerca del límite, amarillo hasta el límite y rojo desde ahí. */
function Tramos({ limite, tope }: { limite: number; tope: number }) {
  const cerca = limite * PARTE_CERCANA
  return (
    <>
      <path className="tacometro__arco tacometro__arco--ok" d={arco(0, cerca, tope)} />
      <path className="tacometro__arco tacometro__arco--wa" d={arco(cerca, limite, tope)} />
      <path className="tacometro__arco tacometro__arco--er" d={arco(limite, tope, tope)} />
    </>
  )
}

function Marcas({ tope }: { tope: number }) {
  // Con escalas largas los números no caben cada 20.
  const paso = tope > 160 ? 40 : 20
  const valores = Array.from({ length: Math.floor(tope / paso) + 1 }, (_, i) => i * paso)
  return (
    <>
      {valores.map((valor) => {
        const fuera = punto(angulo(valor, tope), RADIO)
        const dentro = punto(angulo(valor, tope), RADIO - 7)
        const rotulo = punto(angulo(valor, tope), RADIO - 18)
        return (
          <g key={valor}>
            <line
              className="tacometro__marca"
              x1={dentro.x}
              y1={dentro.y}
              x2={fuera.x}
              y2={fuera.y}
            />
            <text
              // En tamaños chicos los intermedios se ocultan para poder agrandar el resto.
              className={`tacometro__rotulo${valor % 40 ? ' tacometro__rotulo--intermedio' : ''}`}
              x={rotulo.x}
              y={rotulo.y}
            >
              {valor}
            </text>
          </g>
        )
      })}
    </>
  )
}

function descripcion(velocidad: number | null, enVivo: boolean, limite: string | null): string {
  const dato = velocidad === null ? 'sin datos' : `${velocidad} kilómetros por hora`
  if (!enVivo) return `Sin señal. Última velocidad: ${dato}`
  return limite === null ? `Velocidad: ${dato}` : `Velocidad: ${dato}. ${limite}`
}

/** Dice con palabras lo mismo que el color. */
function textoDelLimite(v: number | null, limite: number, zona: string | null | undefined) {
  return v !== null && v > limite
    ? `Exceso: ${v - limite} km/h sobre el límite de ${limite}`
    : `Límite ${limite}${zona ? ` · ${zona}` : ' km/h'}`
}

/**
 * Velocímetro de 0 a 120 km/h cuya escala crece si la lectura la supera. Con límite, el arco se
 * pinta como un semáforo y la aguja y el número toman el color de su tramo.
 *
 * Entre dos lecturas la aguja se desliza; el lector de pantalla recibe solo la lectura.
 */
export function Tacometro({ velocidad, enVivo, limite = null, zona }: Props) {
  const lectura = velocidad === null ? null : Math.max(0, velocidad)
  const dibujada = useValorSuave(lectura, enVivo)
  const rige = enVivo ? limite : null
  const v = dibujada === null ? null : kmhMostrados(dibujada, rige)
  const nivel = nivelDeVelocidad(dibujada, rige)
  const leida = lectura === null ? null : kmhMostrados(lectura, rige)
  const tope = topeDeEscala(lectura ?? 0, dibujada ?? 0, rige ?? 0)
  return (
    <div
      className={`tacometro${enVivo ? '' : ' tacometro--apagado'}${nivel ? ` tacometro--${nivel}` : ''}`}
      role="img"
      aria-label={descripcion(
        leida,
        enVivo,
        rige === null ? null : textoDelLimite(leida, rige, zona),
      )}
    >
      <svg viewBox="0 0 200 156" aria-hidden="true">
        {rige === null ? (
          <path className="tacometro__arco" d={arco(0, tope, tope)} />
        ) : (
          <Tramos limite={rige} tope={tope} />
        )}
        <Marcas tope={tope} />
        {dibujada !== null && (
          <g
            className="tacometro__aguja"
            style={{
              transform: `rotate(${angulo(dibujada, tope)}deg)`,
              transformOrigin: `${CENTRO.x}px ${CENTRO.y}px`,
            }}
          >
            <line x1={CENTRO.x} y1={CENTRO.y - 50} x2={CENTRO.x} y2={CENTRO.y - RADIO - 4} />
          </g>
        )}
        <text className="tacometro__valor" x={CENTRO.x} y={CENTRO.y + 8}>
          {v ?? '—'}
        </text>
        <text className="tacometro__unidad" x={CENTRO.x} y={CENTRO.y + 32}>
          km/h
        </text>
        {!enVivo && (
          <text className="tacometro__aviso" x={CENTRO.x} y={147}>
            última velocidad
          </text>
        )}
      </svg>
      {rige !== null && (
        <p className="tacometro__limite" aria-hidden="true">
          {textoDelLimite(v, rige, zona)}
        </p>
      )}
    </div>
  )
}
