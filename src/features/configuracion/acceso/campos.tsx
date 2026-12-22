import type { ComponentProps } from 'react'
import { Field, Input, Select } from '../../../shared/ui/Field'

interface Base {
  etiqueta: string
  error?: string | undefined
  ayuda?: string
}

/** Campo de texto con etiqueta y error, para evitar la función hija de `Field` en cada uso. */
export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  ...resto
}: Base & Omit<ComponentProps<'input'>, 'id'>) {
  return (
    <Field etiqueta={etiqueta} error={error} ayuda={ayuda} requerido>
      {(p) => <Input {...p} {...resto} />}
    </Field>
  )
}

export function CampoSelect({
  etiqueta,
  error,
  ayuda,
  ...resto
}: Base & Omit<ComponentProps<'select'>, 'id'>) {
  return (
    <Field etiqueta={etiqueta} error={error} ayuda={ayuda} requerido>
      {(p) => <Select {...p} {...resto} />}
    </Field>
  )
}
