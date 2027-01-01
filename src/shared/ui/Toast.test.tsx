import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from './Toast'
import { useToast } from './useToast'

function Disparador() {
  const { avisar } = useToast()
  return (
    <>
      <button type="button" onClick={() => avisar('Vehículo creado')}>
        ok
      </button>
      <button type="button" onClick={() => avisar('No se pudo guardar', 'error')}>
        error
      </button>
    </>
  )
}

function montar() {
  render(
    <ToastProvider>
      <Disparador />
    </ToastProvider>,
  )
}

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('muestra el aviso en la región de estado y lo retira solo a los 6 s', () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: 'ok' }))
    expect(screen.getByRole('status')).toHaveTextContent('Vehículo creado')

    act(() => void vi.advanceTimersByTime(6000))
    expect(screen.queryByText('Vehículo creado')).not.toBeInTheDocument()
  })

  it('apila varios avisos y distingue el de error', () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: 'ok' }))
    fireEvent.click(screen.getByRole('button', { name: 'error' }))

    expect(screen.getByText('Vehículo creado').parentElement).toHaveClass('aviso--ok')
    expect(screen.getByText('No se pudo guardar').parentElement).toHaveClass('aviso--error')
  })

  it('un error dura más que un aviso normal', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'error' }))

    act(() => void vi.advanceTimersByTime(11_999))
    expect(screen.getByText('No se pudo guardar')).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(1))
    expect(screen.queryByText('No se pudo guardar')).not.toBeInTheDocument()
  })

  it('no se va mientras el puntero está encima', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'ok' }))
    const aviso = screen.getByText('Vehículo creado').parentElement as HTMLElement

    fireEvent.mouseEnter(aviso)
    act(() => void vi.advanceTimersByTime(60_000))
    expect(screen.getByText('Vehículo creado')).toBeInTheDocument()

    fireEvent.mouseLeave(aviso)
    act(() => void vi.advanceTimersByTime(6000))
    expect(screen.queryByText('Vehículo creado')).not.toBeInTheDocument()
  })

  it('se puede cerrar a mano', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'ok' }))

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }))

    expect(screen.queryByText('Vehículo creado')).not.toBeInTheDocument()
  })

  it('useToast fuera del proveedor falla con un mensaje claro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() => render(<Disparador />)).toThrow('ToastProvider')
  })
})
