import type { ComponentProps } from 'react'
import type { Filtro } from '../validacion/entrada'
import { Input } from './Field'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onCompositionEnd'> & {
  value: string
  /** Qué queda escrito de lo que se teclea o se pega. */
  filtrar: Filtro
  onValor: (valor: string) => void
  /** No filtra a media composición (tildes con tecla muerta, teclados de móvil). */
  respetarComposicion?: boolean
}

/** Input que solo admite lo que deja pasar su filtro, sin mandar el cursor al final. */
export function InputFiltrado({
  value,
  filtrar,
  onValor,
  respetarComposicion = false,
  ...resto
}: Props) {
  function aplicar(control: HTMLInputElement) {
    const escrito = control.value
    const valor = filtrar(escrito, value)
    if (valor !== escrito) {
      // `selectionStart` es null en los tipos sin cursor, como `email`.
      const cursor = control.selectionStart
      control.value = valor
      if (cursor !== null && cursor < escrito.length) {
        const destino =
          valor === value
            ? cursor - (escrito.length - value.length)
            : filtrar(escrito.slice(0, cursor), '').length
        control.setSelectionRange(Math.max(destino, 0), Math.max(destino, 0))
      }
    }
    onValor(valor)
  }

  return (
    <Input
      {...resto}
      value={value}
      onChange={(e) => {
        const componiendo = (e.nativeEvent as Partial<InputEvent>).isComposing
        if (respetarComposicion && componiendo) onValor(e.target.value)
        else aplicar(e.target)
      }}
      onCompositionEnd={(e) => {
        if (respetarComposicion) aplicar(e.currentTarget)
      }}
    />
  )
}
