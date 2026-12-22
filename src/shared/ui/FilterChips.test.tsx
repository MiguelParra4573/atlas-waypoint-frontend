import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FilterChips } from './FilterChips'

const opciones = [
  { valor: 'todos', etiqueta: 'Todos', conteo: 7 },
  { valor: 'activos', etiqueta: 'Activos', conteo: 5 },
  { valor: 'inactivos', etiqueta: 'Inactivos' },
] as const

describe('FilterChips', () => {
  it('muestra las opciones con su conteo y marca la activa', () => {
    render(
      <FilterChips
        etiqueta="Filtrar por estado"
        opciones={[...opciones]}
        valor="activos"
        onCambio={vi.fn()}
      />,
    )

    expect(screen.getByRole('group', { name: 'Filtrar por estado' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todos 7' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Activos 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Inactivos' })).toBeInTheDocument()
  })

  it('al pulsar una opción avisa con su valor', () => {
    const onCambio = vi.fn()
    render(
      <FilterChips etiqueta="Estado" opciones={[...opciones]} valor="todos" onCambio={onCambio} />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Inactivos' }))

    expect(onCambio).toHaveBeenCalledWith('inactivos')
  })
})
