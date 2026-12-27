import { useId } from 'react'
import { Field, Input } from '../../../shared/ui/Field'
import type { ErroresEnLinea } from '../../../shared/validacion'
import { LABORABLES, terminaAlDiaSiguiente } from './horario'
import { DIAS, NOMBRE_DIA, type DiaPico } from './picoYPlacaApi'
import type { Horario } from './reglasApi'

interface Props {
  valor: Horario
  onCambio: (valor: Horario) => void
  errores: ErroresEnLinea
  /** Error del backend sobre el horario completo. */
  errorServidor: string | undefined
  ayuda?: string
}

/** Días de la semana y hora de inicio y de fin de una regla propia. */
export function CamposHorario({ valor, onCambio, errores, errorServidor, ayuda }: Props) {
  const id = useId()
  const errorDias = errores.error('horario.days')

  function elegirDias(days: readonly DiaPico[]) {
    onCambio({ ...valor, days: DIAS.filter((d) => days.includes(d)) })
    errores.tocar('horario.days')
  }

  return (
    <fieldset
      className="regla__tipos pico-franjas"
      aria-describedby={errorServidor ? `${id}-horario` : undefined}
    >
      <legend className="a-label">Horario</legend>
      <p className="a-field__ayuda">{ayuda ? `${ayuda} Hora de Ecuador.` : 'Hora de Ecuador.'}</p>
      <div role="group" aria-label="Días" aria-describedby={errorDias ? `${id}-dias` : undefined}>
        <div className="regla__casillas">
          {DIAS.map((dia) => (
            <label key={dia} className="a-casilla">
              <input
                type="checkbox"
                checked={valor.days.includes(dia)}
                onChange={(e) =>
                  elegirDias(
                    e.target.checked ? [...valor.days, dia] : valor.days.filter((d) => d !== dia),
                  )
                }
              />
              {NOMBRE_DIA[dia]}
            </label>
          ))}
        </div>
        <div className="regla__atajos">
          <button
            type="button"
            className="a-btn a-btn--secondary a-btn--alto"
            onClick={() => elegirDias(LABORABLES)}
          >
            Lunes a viernes
          </button>
          <button
            type="button"
            className="a-btn a-btn--secondary a-btn--alto"
            onClick={() => elegirDias(DIAS)}
          >
            Todos
          </button>
        </div>
        {errorDias && (
          <p id={`${id}-dias`} role="alert" className="a-field__error">
            {errorDias}
          </p>
        )}
      </div>
      <div className="pico-franja">
        {(['start', 'end'] as const).map((extremo) => (
          <Field
            key={extremo}
            etiqueta={extremo === 'start' ? 'Hora de inicio' : 'Hora de fin'}
            ancho="corto"
            error={errores.error(`horario.${extremo}`)}
          >
            {(p) => (
              <Input
                {...p}
                type="time"
                value={valor[extremo]}
                onChange={(e) => onCambio({ ...valor, [extremo]: e.target.value })}
                onBlur={() => errores.tocar(`horario.${extremo}`)}
              />
            )}
          </Field>
        ))}
      </div>
      {terminaAlDiaSiguiente(valor) && (
        <p role="status" className="a-field__ayuda">
          Termina al día siguiente
        </p>
      )}
      {errorServidor && (
        <p id={`${id}-horario`} role="alert" className="a-field__error">
          {errorServidor}
        </p>
      )}
    </fieldset>
  )
}
