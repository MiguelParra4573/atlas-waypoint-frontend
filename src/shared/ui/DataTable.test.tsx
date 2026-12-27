import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, type Columna } from './DataTable'

interface Fila {
  id: string
  nombre: string
  placa: string
}

const columnas: Columna<Fila>[] = [
  { id: 'nombre', encabezado: 'Nombre', celda: (f) => f.nombre },
  { id: 'placa', encabezado: 'Placa', celda: (f) => f.placa, alinear: 'derecha', ancho: '120px' },
]
const filas: Fila[] = [
  { id: '1', nombre: 'Ana', placa: 'PBA-1234' },
  { id: '2', nombre: 'Luis', placa: 'PCD-5678' },
]

function tabla(extra: Partial<Parameters<typeof DataTable<Fila>>[0]> = {}) {
  return render(
    <DataTable
      etiqueta="Conductores"
      columnas={columnas}
      filas={filas}
      clave={(f) => f.id}
      {...extra}
    />,
  )
}

describe('DataTable', () => {
  it('pinta encabezados y una fila por registro', () => {
    tabla()

    const t = within(screen.getByRole('table', { name: 'Conductores' }))
    expect(t.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Nombre', 'Placa'])
    expect(t.getAllByRole('row')).toHaveLength(3)
    expect(t.getByText('PCD-5678')).toBeInTheDocument()
  })

  it('una columna sin corte marca su cabecera y sus celdas', () => {
    render(
      <DataTable
        etiqueta="Conductores"
        columnas={[{ ...columnas[1]!, sinCorte: true }]}
        filas={filas}
        clave={(f) => f.id}
      />,
    )

    expect(screen.getByRole('columnheader')).toHaveClass('tabla__der', 'tabla__sin-corte')
    expect(screen.getByRole('cell', { name: 'PBA-1234' })).toHaveClass('tabla__sin-corte')
  })

  it('sin onSeleccionar las filas no son interactivas', () => {
    tabla()

    expect(screen.getByText('Ana').closest('tr')).not.toHaveAttribute('tabindex')
  })

  it('el clic selecciona la fila y marca la seleccionada', () => {
    const onSeleccionar = vi.fn()
    tabla({ onSeleccionar, seleccionada: '2' })

    fireEvent.click(screen.getByText('Ana'))

    expect(onSeleccionar).toHaveBeenCalledWith(filas[0])
    expect(screen.getByText('Luis').closest('tr')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Ana').closest('tr')).not.toHaveAttribute('aria-current')
  })

  it('Enter y Espacio seleccionan desde el teclado; otras teclas no', () => {
    const onSeleccionar = vi.fn()
    tabla({ onSeleccionar })
    const fila = screen.getByText('Luis').closest('tr')!

    fireEvent.keyDown(fila, { key: 'Enter' })
    fireEvent.keyDown(fila, { key: ' ' })
    fireEvent.keyDown(fila, { key: 'a' })

    expect(onSeleccionar).toHaveBeenCalledTimes(2)
  })

  it('una tecla dentro de un control de la fila no la selecciona', () => {
    const onSeleccionar = vi.fn()
    render(
      <DataTable
        etiqueta="X"
        columnas={[
          { id: 'a', encabezado: 'A', celda: () => <button type="button">Editar</button> },
        ]}
        filas={[{ id: '1', nombre: '', placa: '' }]}
        clave={(f) => f.id}
        onSeleccionar={onSeleccionar}
      />,
    )

    fireEvent.keyDown(screen.getByRole('button', { name: 'Editar' }), { key: 'Enter' })

    expect(onSeleccionar).not.toHaveBeenCalled()
  })

  it('sin filas muestra el estado vacío', () => {
    tabla({ filas: [], vacio: 'No hay conductores' })

    expect(screen.getByText('No hay conductores')).toBeInTheDocument()
  })

  it('el estado vacío por defecto es "Sin resultados"', () => {
    tabla({ filas: [] })

    expect(screen.getByText('Sin resultados')).toBeInTheDocument()
  })

  it('mientras carga avisa y no muestra filas ni vacío', () => {
    tabla({ cargando: true })

    expect(screen.getByRole('status')).toHaveTextContent('Cargando')
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByText('Ana')).not.toBeInTheDocument()
    expect(screen.queryByText('Sin resultados')).not.toBeInTheDocument()
  })
})
