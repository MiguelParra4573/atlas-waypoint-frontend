import type { ComponentProps } from 'react'
import { Field, Input, Select, type Ancho } from '../../../shared/ui/Field'

interface Base {
  etiqueta: string
  error?: string | undefined
  ayuda?: string
  ancho?: Ancho
  contador?: { valor: string; maximo: number }
}

/** Campo de texto con etiqueta y error, para evitar la función hija de `Field` en cada uso. */
export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  ancho,
  contador,
  ...resto
}: Base & Omit<ComponentProps<'input'>, 'id'>) {
  return (
    <Field
      etiqueta={etiqueta}
      error={error}
      ayuda={ayuda}
      ancho={ancho}
      contador={contador}
      requerido
    >
      {(p) => <Input {...p} {...resto} />}
    </Field>
  )
}

export function CampoSelect({
  etiqueta,
  error,
  ayuda,
  ancho,
  ...resto
}: Omit<Base, 'contador'> & Omit<ComponentProps<'select'>, 'id'>) {
  return (
    <Field etiqueta={etiqueta} error={error} ayuda={ayuda} ancho={ancho} requerido>
      {(p) => <Select {...p} {...resto} />}
    </Field>
  )
}
