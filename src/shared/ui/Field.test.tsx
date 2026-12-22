import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field, Input, Select } from './Field'

describe('Field', () => {
  it('enlaza la etiqueta con el control', () => {
    render(<Field etiqueta="Placa">{(p) => <Input {...p} />}</Field>)

    expect(screen.getByLabelText('Placa')).toHaveClass('a-input')
    expect(screen.getByLabelText('Placa')).not.toHaveAttribute('aria-invalid')
  })

  it('marca el requerido sin ensuciar el nombre accesible', () => {
    render(
      <Field etiqueta="Placa" requerido>
        {(p) => <Input {...p} />}
      </Field>,
    )

    expect(screen.getByRole('textbox', { name: /^Placa/ })).toBeInTheDocument()
  })

  it('con error lo muestra, marca el control inválido y lo describe', () => {
    render(
      <Field etiqueta="Placa" error="La placa ya existe">
        {(p) => <Input {...p} />}
      </Field>,
    )

    const input = screen.getByLabelText('Placa')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('La placa ya existe')
    expect(screen.getByRole('alert')).toHaveTextContent('La placa ya existe')
  })

  it('con ayuda y sin error la muestra como descripción', () => {
    render(
      <Field etiqueta="Tipo" ayuda="Elige el tipo de carrocería">
        {(p) => (
          <Select {...p} defaultValue="a">
            <option value="a">A</option>
          </Select>
        )}
      </Field>,
    )

    expect(screen.getByLabelText('Tipo')).toHaveAccessibleDescription('Elige el tipo de carrocería')
    expect(screen.getByLabelText('Tipo')).toHaveClass('a-select')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('cada campo tiene su propio id', () => {
    render(
      <>
        <Field etiqueta="A">{(p) => <Input {...p} />}</Field>
        <Field etiqueta="B">{(p) => <Input {...p} />}</Field>
      </>,
    )

    expect(screen.getByLabelText('A').id).not.toBe(screen.getByLabelText('B').id)
  })
})
