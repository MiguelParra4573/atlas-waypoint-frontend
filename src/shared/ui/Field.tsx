import { useId, type ComponentProps, type ReactNode } from 'react'
import './primitivas.css'

/** Atributos que el control (input, select, textarea) debe recibir para quedar enlazado al campo. */
export interface ControlProps {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

interface FieldProps {
  etiqueta: string
  /** Mensaje de error visible bajo el control; también marca el control como inválido. */
  error?: string | null | undefined
  /** Texto de ayuda bajo el control. */
  ayuda?: ReactNode
  requerido?: boolean
  /** Recibe los atributos de accesibilidad: `{(p) => <Input {...p} value={…} />}`. */
  children: (control: ControlProps) => ReactNode
}

/** Etiqueta, control y error de un campo de formulario, enlazados con id y aria-describedby. */
export function Field({ etiqueta, error, ayuda, requerido, children }: FieldProps) {
  const id = useId()
  const idMensaje = `${id}-mensaje`
  const hayMensaje = Boolean(error) || Boolean(ayuda)
  return (
    <div className="a-field">
      <label className="a-label" htmlFor={id}>
        {etiqueta}
        {requerido && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': hayMensaje ? idMensaje : undefined,
      })}
      {error ? (
        <p id={idMensaje} role="alert" className="a-field__error">
          {error}
        </p>
      ) : (
        ayuda && (
          <p id={idMensaje} className="a-field__ayuda">
            {ayuda}
          </p>
        )
      )}
    </div>
  )
}

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input {...props} className={`a-input ${className}`.trim()} />
}

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select {...props} className={`a-input a-select ${className}`.trim()} />
}
