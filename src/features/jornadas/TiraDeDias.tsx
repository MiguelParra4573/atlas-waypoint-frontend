import { diaSemana, fechaLegible, sumarDias } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { DIAS_A_LA_VISTA, diaLargo } from './dias'

interface Props {
  dias: readonly string[]
  elegido: string
  hoy: string
  /** Jornadas por día; `undefined` mientras no se sabe. */
  cuantas: ReadonlyMap<string, number> | undefined
  alElegir: (dia: string) => void
}

export function TiraDeDias({ dias, elegido, hoy, cuantas, alElegir }: Props) {
  return (
    <nav className="jornadas__semana" aria-label="Elegir el día">
      <div className="jornadas__saltos">
        <Boton
          icono="volver"
          tamano="alto"
          onClick={() => alElegir(sumarDias(elegido, -DIAS_A_LA_VISTA))}
        >
          Días anteriores
        </Boton>
        <Boton
          icono="siguiente"
          tamano="alto"
          onClick={() => alElegir(sumarDias(elegido, DIAS_A_LA_VISTA))}
        >
          Días siguientes
        </Boton>
      </div>
      <ul className="jornadas__dias">
        {dias.map((dia) => {
          const n = cuantas?.get(dia) ?? 0
          const rutas = cuantas ? `${n} ${n === 1 ? 'ruta' : 'rutas'}` : '—'
          const mes = fechaLegible(dia).split(' ')[2]?.slice(0, 3)
          return (
            <li key={dia}>
              <button
                type="button"
                className="jornadas__dia"
                aria-current={dia === elegido ? 'date' : undefined}
                aria-label={`${diaLargo(dia)}${dia === hoy ? ', hoy' : ''}${cuantas ? `, ${rutas}` : ''}`}
                onClick={() => alElegir(dia)}
              >
                <span>{dia === hoy ? 'Hoy' : diaSemana(dia).slice(0, 3)}</span>
                <strong className="num">
                  {Number(dia.slice(8))} {mes}
                </strong>
                <span className="jornadas__dia-rutas num">{rutas}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
