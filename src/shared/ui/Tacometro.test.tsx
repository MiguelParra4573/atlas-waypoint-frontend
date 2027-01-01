import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tacometro } from './Tacometro'
import { dejarDeAnimar, pedirMenosMovimiento } from './testingMovimiento'

const aguja = () => document.querySelector<SVGGElement>('.tacometro__aguja')
const rotulos = () =>
  [...document.querySelectorAll('.tacometro__rotulo')].map((t) => Number(t.textContent))

describe('Tacometro', () => {
  afterEach(() => {
    vi.useRealTimers()
    dejarDeAnimar()
  })

  it('muestra la velocidad en la escala de 0 a 120', () => {
    render(<Tacometro velocidad={60.4} enVivo />)
    expect(
      screen.getByRole('img', { name: 'Velocidad: 60 kilómetros por hora' }),
    ).toHaveTextContent('60')
    expect(rotulos()).toEqual([0, 20, 40, 60, 80, 100, 120])
    // El número va redondeado; la aguja, en la lectura exacta.
    expect(aguja()?.style.transform).toBe('rotate(0.8deg)')
    expect(screen.queryByText('última velocidad')).not.toBeInTheDocument()
  })

  it('con movimiento reducido la aguja salta a cada lectura', () => {
    pedirMenosMovimiento()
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

  it('pasa de forma continua de una lectura a la siguiente, y anuncia solo la lectura', () => {
    vi.useFakeTimers()
    const { rerender } = render(<Tacometro velocidad={40} enVivo limite={50} />)
    rerender(<Tacometro velocidad={0} enVivo limite={50} />)
    const valor = () => Number(document.querySelector('.tacometro__valor')?.textContent)

    act(() => vi.advanceTimersByTime(500))
    expect(valor()).toBeGreaterThan(10)
    expect(valor()).toBeLessThan(30)
    expect(screen.getByRole('img')).toHaveAccessibleName(/^Velocidad: 0 kilómetros por hora/)

    act(() => vi.advanceTimersByTime(700))
    expect(valor()).toBe(0)
    expect(aguja()?.style.transform).toBe('rotate(-120deg)')
  })

  it.each([
    [45, 'ok', 'Límite 50 · Quito Norte'],
    [46, 'wa', 'Límite 50 · Quito Norte'],
    [50, 'wa', 'Límite 50 · Quito Norte'],
    [62, 'er', 'Exceso: 12 km/h sobre el límite de 50'],
  ])('a %s km/h con límite 50 queda en %s y lo dice con palabras', (velocidad, nivel, texto) => {
    render(<Tacometro velocidad={velocidad} enVivo limite={50} zona="Quito Norte" />)
    const dial = screen.getByRole('img', {
      name: `Velocidad: ${velocidad} kilómetros por hora. ${texto}`,
    })
    expect(dial).toHaveClass(`tacometro--${nivel}`)
    expect(screen.getByText(texto)).toBeInTheDocument()
    expect(document.querySelectorAll('.tacometro__arco')).toHaveLength(3)
  })

  it('sin límite no hay colores ni texto del límite', () => {
    render(<Tacometro velocidad={100} enVivo limite={null} />)
    expect(screen.getByRole('img').className).toBe('tacometro')
    expect(document.querySelectorAll('.tacometro__arco')).toHaveLength(1)
    expect(document.querySelector('.tacometro__limite')).toBeNull()
  })

  it('sin señal no hay semáforo aunque se conozca el límite', () => {
    render(<Tacometro velocidad={100} enVivo={false} limite={50} zona="Quito Norte" />)
    expect(screen.getByRole('img').className).toBe('tacometro tacometro--apagado')
    expect(document.querySelectorAll('.tacometro__arco')).toHaveLength(1)
    expect(document.querySelector('.tacometro__limite')).toBeNull()
  })
})
