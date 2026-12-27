import { useId, useRef } from 'react'
import { Field, Input } from '../../../shared/ui/Field'
import type { FranjaPico } from '../../../shared/picoYPlaca'
import type { ErroresEnLinea } from '../../../shared/validacion'
import { MAXIMO_FRANJAS } from './picoYPlacaApi'

/** Una franja en edición: `clave` la identifica aunque se quiten otras. */
export interface FranjaEnEdicion extends FranjaPico {
  clave: number
  /** La acaba de añadir el usuario: recibe el foco. */
  nueva?: boolean
}

interface Props {
  franjas: FranjaEnEdicion[]
  onCambio: (franjas: FranjaEnEdicion[]) => void
  errores: ErroresEnLinea
  /** Error del backend sobre el conjunto de franjas. */
  errorServidor: string | undefined
}

export function CamposFranjas({ franjas, onCambio, errores, errorServidor }: Props) {
  const grupo = useRef<HTMLFieldSetElement>(null)
  const idError = useId()

  function cambiar(clave: number, cambio: Partial<FranjaPico>) {
    onCambio(franjas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)))
  }

  return (
    <fieldset
      ref={grupo}
      tabIndex={-1}
      className="regla__tipos pico-franjas"
      aria-describedby={errorServidor ? idError : undefined}
    >
      <legend className="a-label">Franjas horarias</legend>
      <p className="a-field__ayuda">
        Hora de Ecuador. La restricción empieza a la hora de inicio y termina al llegar la de fin.
      </p>
      {franjas.map((f, i) => {
        const campo = `franja-${f.clave}`
        const error = errores.error(campo)
        const idFranja = `${idError}-${f.clave}`
        return (
          <div key={f.clave} role="group" aria-label={`Franja ${i + 1}`}>
            <div className="pico-franja">
              {(['start', 'end'] as const).map((extremo) => (
                <Field
                  key={extremo}
                  etiqueta={extremo === 'start' ? 'Inicio' : 'Fin'}
                  ancho="corto"
                >
                  {(p) => (
                    <Input
                      {...p}
                      type="time"
                      autoFocus={f.nueva && extremo === 'start'}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? idFranja : undefined}
                      value={f[extremo]}
                      onChange={(e) => cambiar(f.clave, { [extremo]: e.target.value })}
                      onBlur={() => errores.tocar(campo)}
                    />
                  )}
                </Field>
              ))}
              <button
                type="button"
                className="a-btn a-btn--secondary a-btn--alto"
                aria-label={`Quitar franja ${i + 1}`}
                disabled={franjas.length === 1}
                onClick={() => {
                  onCambio(franjas.filter((o) => o.clave !== f.clave))
                  // El botón desaparece: sin esto el foco saldría de la ventana.
                  grupo.current?.focus()
                }}
              >
                Quitar
              </button>
            </div>
            {error && (
              <p id={idFranja} role="alert" className="a-field__error">
                {error}
              </p>
            )}
          </div>
        )
      })}
      {errorServidor && (
        <p id={idError} role="alert" className="a-field__error">
          {errorServidor}
        </p>
      )}
      {franjas.length < MAXIMO_FRANJAS && (
        <button
          type="button"
          className="a-btn a-btn--secondary a-btn--alto"
          onClick={() =>
            onCambio([
              ...franjas,
              {
                clave: Math.max(0, ...franjas.map((f) => f.clave)) + 1,
                start: '',
                end: '',
                nueva: true,
              },
            ])
          }
        >
          Añadir franja
        </button>
      )}
    </fieldset>
  )
}
