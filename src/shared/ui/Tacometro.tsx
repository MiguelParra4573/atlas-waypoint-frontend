import './tacometro.css'

interface Props {
  /** km/h de la última lectura; `null` si el dispositivo no la envió. */
  velocidad: number | null
  /** `false` sin señal: queda gris y avisa que el dato no es de ahora. */
  enVivo: boolean
}

const ESCALA_BASE = 120
/** Grados que barre la escala, repartidos a ambos lados de la vertical. */
const BARRIDO = 240
const CENTRO = { x: 100, y: 92 }
const RADIO = 80

/** El tope de la escala: 120, o el múltiplo de 20 que alcance a la velocidad. */
function topeDeEscala(velocidad: number | null): number {
  return velocidad === null || velocidad <= ESCALA_BASE
    ? ESCALA_BASE
    : Math.ceil(velocidad / 20) * 20
}

const angulo = (valor: number, tope: number) => -BARRIDO / 2 + (BARRIDO * valor) / tope

function punto(grados: number, radio: number) {
  const rad = (grados * Math.PI) / 180
  return {
    x: +(CENTRO.x + radio * Math.sin(rad)).toFixed(2),
    y: +(CENTRO.y - radio * Math.cos(rad)).toFixed(2),
  }
}

const inicio = punto(-BARRIDO / 2, RADIO)
const fin = punto(BARRIDO / 2, RADIO)
const ARCO = `M ${inicio.x} ${inicio.y} A ${RADIO} ${RADIO} 0 1 1 ${fin.x} ${fin.y}`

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

function descripcion(velocidad: number | null, enVivo: boolean): string {
  const dato = velocidad === null ? 'sin datos' : `${velocidad} kilómetros por hora`
  return enVivo ? `Velocidad: ${dato}` : `Sin señal. Última velocidad: ${dato}`
}

/** Velocímetro de 0 a 120 km/h cuya escala crece si la lectura la supera. */
export function Tacometro({ velocidad, enVivo }: Props) {
  const v = velocidad === null ? null : Math.max(0, Math.round(velocidad))
  const tope = topeDeEscala(v)
  return (
    <div
      className={`tacometro${enVivo ? '' : ' tacometro--apagado'}`}
      role="img"
      aria-label={descripcion(v, enVivo)}
    >
      <svg viewBox="0 0 200 156" aria-hidden="true">
        <path className="tacometro__arco" d={ARCO} />
        <Marcas tope={tope} />
        {v !== null && (
          <g
            className="tacometro__aguja"
            style={{
              transform: `rotate(${angulo(v, tope)}deg)`,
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
    </div>
  )
}
