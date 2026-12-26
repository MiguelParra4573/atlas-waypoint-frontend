import { useId, type ComponentProps, type ReactNode } from 'react'
import './primitivas.css'

/** Atributos que el control (input, select, textarea) debe recibir para quedar enlazado al campo. */
export interface ControlProps {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** Ancho del control según lo que se escribe en él; por defecto ocupa toda la columna. */
export type Ancho = 'corto' | 'medio' | 'completo'

interface FieldProps {
  etiqueta: string
  /** Mensaje de error visible bajo el control; también marca el control como inválido. */
  error?: string | null | undefined
  /** Texto de ayuda bajo el control. */
  ayuda?: ReactNode
  requerido?: boolean
  ancho?: Ancho | undefined
  /** Muestra cuántos caracteres van cuando se llega al 80 % del máximo. */
  contador?: { valor: string; maximo: number } | undefined
  /** Recibe los atributos de accesibilidad: `{(p) => <Input {...p} value={…} />}`. */
  children: (control: ControlProps) => ReactNode
}

/** Etiqueta, control y error de un campo de formulario, enlazados con id y aria-describedby. */
export function Field({
  etiqueta,
  error,
  ayuda,
  requerido,
  ancho = 'completo',
  contador,
  children,
}: FieldProps) {
  const id = useId()
  const idMensaje = `${id}-mensaje`
  const hayMensaje = Boolean(error) || Boolean(ayuda)
  return (
    <div className={ancho === 'completo' ? 'a-field' : `a-field a-field--${ancho}`}>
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
      {/* Sin región viva: el lector de pantalla no debe anunciarlo en cada tecla. */}
      {contador && contador.valor.length >= contador.maximo * 0.8 && (
        <span className="a-field__contador">
          {contador.valor.length}/{contador.maximo}
        </span>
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
