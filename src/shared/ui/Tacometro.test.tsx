import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Tacometro } from './Tacometro'

const aguja = () => document.querySelector<SVGGElement>('.tacometro__aguja')
const rotulos = () =>
  [...document.querySelectorAll('.tacometro__rotulo')].map((t) => Number(t.textContent))

describe('Tacometro', () => {
  it('muestra la velocidad en la escala de 0 a 120', () => {
    render(<Tacometro velocidad={60.4} enVivo />)
    expect(
      screen.getByRole('img', { name: 'Velocidad: 60 kilómetros por hora' }),
    ).toHaveTextContent('60')
    expect(rotulos()).toEqual([0, 20, 40, 60, 80, 100, 120])
    expect(aguja()?.style.transform).toBe('rotate(0deg)')
    expect(screen.queryByText('última velocidad')).not.toBeInTheDocument()
  })

  it('la aguja se mueve con cada lectura', () => {
    const { rerender } = render(<Tacometro velocidad={0} enVivo />)
    expect(aguja()?.style.transform).toBe('rotate(-120deg)')
    rerender(<Tacometro velocidad={120} enVivo />)
    expect(aguja()?.style.transform).toBe('rotate(120deg)')
  })

  it('por encima de 120 la escala crece', () => {
    render(<Tacometro velocidad={150} enVivo />)
    expect(rotulos().at(-1)).toBe(160)
    expect(aguja()?.style.transform).toBe('rotate(105deg)')
  })

  it('en escalas largas salta de 40 en 40', () => {
    render(<Tacometro velocidad={190} enVivo />)
    expect(rotulos()).toEqual([0, 40, 80, 120, 160, 200])
  })

  it('marca los rótulos intermedios, que en tamaños chicos se ocultan', () => {
    render(<Tacometro velocidad={60} enVivo />)
    const intermedios = document.querySelectorAll('.tacometro__rotulo--intermedio')
    expect([...intermedios].map((t) => t.textContent)).toEqual(['20', '60', '100'])
  })

  it('sin señal queda gris y dice que es la última velocidad', () => {
    render(<Tacometro velocidad={40} enVivo={false} />)
    const dial = screen.getByRole('img', {
      name: 'Sin señal. Última velocidad: 40 kilómetros por hora',
    })
    expect(dial).toHaveClass('tacometro--apagado')
    expect(screen.getByText('última velocidad')).toBeInTheDocument()
  })

  it('sin velocidad muestra una raya y no tiene aguja', () => {
    render(<Tacometro velocidad={null} enVivo />)
    expect(screen.getByRole('img', { name: 'Velocidad: sin datos' })).toHaveTextContent('—')
    expect(aguja()).toBeNull()
  })
})
