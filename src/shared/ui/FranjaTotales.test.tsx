import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FranjaTotales } from './FranjaTotales'

const totales = () =>
  within(screen.getByRole('list', { name: 'Vehículos por estado' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent)

describe('FranjaTotales', () => {
  it('muestra todos los estados del catálogo, en orden, aunque estén en cero', () => {
    render(
      <FranjaTotales
        etiqueta="Vehículos por estado"
        catalogo="vehiculo"
        totales={{ IDLE: 3, ACTIVE: 12 }}
      />,
    )

    expect(totales()).toEqual(['Activo 12', 'Disponible 3', 'Mantenimiento 0', 'De baja 0'])
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('sin datos todavía no inventa ceros', () => {
    render(
      <FranjaTotales etiqueta="Vehículos por estado" catalogo="vehiculo" totales={undefined} />,
    )

    expect(totales()[0]).toBe('Activo —')
  })

  it('un estado nuevo del servidor se añade al final, legible', () => {
    render(
      <FranjaTotales
        etiqueta="Vehículos por estado"
        catalogo="vehiculo"
        totales={{ IN_REPAIR: 2 }}
      />,
    )

    expect(totales()).toHaveLength(5)
    expect(totales().at(-1)).toBe('In repair 2')
  })

  it('pulsar un total fija ese filtro, y pulsarlo otra vez lo quita', () => {
    const alElegir = vi.fn()
    render(
      <FranjaTotales
        etiqueta="Vehículos por estado"
        catalogo="vehiculo"
        totales={{ ACTIVE: 12 }}
        seleccionado="IDLE"
        alElegir={alElegir}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Activo 12' }))
    expect(alElegir).toHaveBeenLastCalledWith('ACTIVE')

    const elegido = screen.getByRole('button', { name: 'Disponible 0', pressed: true })
    fireEvent.click(elegido)
    expect(alElegir).toHaveBeenLastCalledWith(null)
  })
})
