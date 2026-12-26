import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import {
  filtrarCorreo,
  filtrarEntero,
  filtrarNombrePersona,
  filtrarPlaca,
  type Filtro,
} from '../validacion/entrada'
import { InputFiltrado } from './InputFiltrado'

interface Props {
  filtrar: Filtro
  inicial?: string
  tipo?: string
  respetarComposicion?: boolean
}

function Campo({ filtrar, inicial = '', tipo = 'text', respetarComposicion = false }: Props) {
  const [valor, setValor] = useState(inicial)
  return (
    <InputFiltrado
      aria-label="Campo"
      type={tipo}
      value={valor}
      filtrar={filtrar}
      onValor={setValor}
      respetarComposicion={respetarComposicion}
    />
  )
}

const campo = () => screen.getByLabelText<HTMLInputElement>('Campo')

/** Teclea `caracter` en la posición `en`, dejando el cursor detrás como lo haría el navegador. */
function teclear(caracter: string, en: number) {
  const control = campo()
  const texto = control.value.slice(0, en) + caracter + control.value.slice(en)
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(control, texto)
  control.setSelectionRange(en + 1, en + 1)
  fireEvent.input(control)
}

describe('InputFiltrado', () => {
  it('escribe lo que deja pasar el filtro', () => {
    render(<Campo filtrar={filtrarPlaca} />)

    fireEvent.change(campo(), { target: { value: 'pba1234' } })

    expect(campo()).toHaveValue('PBA-1234')
  })

  it('un carácter rechazado a mitad de texto no mueve el cursor', () => {
    render(<Campo filtrar={filtrarEntero(6)} inicial="1500" />)

    teclear('.', 2)

    expect(campo()).toHaveValue('1500')
    expect(campo().selectionStart).toBe(2)
  })

  it('al corregir a mitad de texto el cursor queda detrás de lo escrito', () => {
    render(<Campo filtrar={filtrarPlaca} inicial="PA-1234" />)

    teclear('b', 1)

    expect(campo()).toHaveValue('PBA-1234')
    expect(campo().selectionStart).toBe(2)
  })

  it('no filtra mientras se compone una tilde y sí al terminar', () => {
    render(<Campo filtrar={filtrarNombrePersona} inicial="Jos" respetarComposicion />)

    fireEvent.input(campo(), { target: { value: 'Jos´' }, isComposing: true })
    expect(campo()).toHaveValue('Jos´')

    fireEvent.input(campo(), { target: { value: 'José1' }, isComposing: true })
    fireEvent.compositionEnd(campo())
    expect(campo()).toHaveValue('José')
  })

  it('funciona en un tipo sin cursor, como el correo', () => {
    render(<Campo filtrar={filtrarCorreo} tipo="email" />)

    fireEvent.change(campo(), { target: { value: 'ana @atlas.demo' } })

    expect(campo()).toHaveValue('ana@atlas.demo')
  })
})
