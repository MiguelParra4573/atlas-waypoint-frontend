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

  it('muestra el aviso en la región de estado y lo retira solo a los 5 s', () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: 'ok' }))
    expect(screen.getByRole('status')).toHaveTextContent('Vehículo creado')

    act(() => void vi.advanceTimersByTime(5000))
    expect(screen.queryByText('Vehículo creado')).not.toBeInTheDocument()
  })

  it('apila varios avisos y distingue el de error', () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: 'ok' }))
    fireEvent.click(screen.getByRole('button', { name: 'error' }))

    expect(screen.getByText('Vehículo creado').parentElement).toHaveClass('aviso--ok')
    expect(screen.getByText('No se pudo guardar').parentElement).toHaveClass('aviso--error')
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
