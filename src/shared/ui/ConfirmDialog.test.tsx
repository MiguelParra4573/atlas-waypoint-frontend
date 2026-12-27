import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

function dialogo(extra: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const props = { onConfirmar: vi.fn(), onCancelar: vi.fn() }
  render(
    <ConfirmDialog
      abierto
      titulo="Dar de baja el vehículo"
      mensaje="PBA-1234 dejará de aparecer en la operación."
      textoConfirmar="Dar de baja"
      iconoConfirmar="darDeBaja"
      peligro
      {...props}
      {...extra}
    />,
  )
  return props
}

describe('ConfirmDialog', () => {
  it('cerrado no pinta nada', () => {
    dialogo({ abierto: false })

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('muestra título y mensaje, y el foco arranca en Cancelar', () => {
    dialogo()

    const d = screen.getByRole('alertdialog', { name: 'Dar de baja el vehículo' })
    expect(d).toHaveAccessibleDescription('PBA-1234 dejará de aparecer en la operación.')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  })

  it('confirmar y cancelar avisan; Escape cancela', () => {
    const { onConfirmar, onCancelar } = dialogo()

    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })

    expect(onConfirmar).toHaveBeenCalledOnce()
    expect(onCancelar).toHaveBeenCalledTimes(2)
  })

  it('el botón de peligro usa el estilo de peligro y el normal el primario', () => {
    dialogo()
    expect(screen.getByRole('button', { name: 'Dar de baja' })).toHaveClass('a-btn--danger')
  })

  it('sin peligro y con texto por defecto es un botón primario "Confirmar"', () => {
    render(
      <ConfirmDialog abierto titulo="T" mensaje="M" onConfirmar={vi.fn()} onCancelar={vi.fn()} />,
    )

    expect(screen.getByRole('button', { name: 'Confirmar' })).toHaveClass('a-btn--primary')
  })

  it('cada botón lleva su icono, decorativo', () => {
    dialogo()

    const icono = (nombre: string) =>
      screen.getByRole('button', { name: nombre }).querySelector('.i')
    expect(icono('Cancelar')).toHaveClass('i-x')
    expect(icono('Dar de baja')).toHaveClass('i-ban')
    expect(icono('Dar de baja')).toHaveAttribute('aria-hidden', 'true')
  })

  it('procesando deshabilita la confirmación', () => {
    dialogo({ procesando: true })

    expect(screen.getByRole('button', { name: 'Procesando…' })).toBeDisabled()
  })

  it('al cerrar devuelve el foco a lo que lo tenía', () => {
    const vista = (abierto: boolean) => (
      <>
        <button type="button">Eliminar rol</button>
        <ConfirmDialog
          abierto={abierto}
          titulo="T"
          mensaje="M"
          onConfirmar={vi.fn()}
          onCancelar={vi.fn()}
        />
      </>
    )
    const { rerender } = render(vista(false))
    const origen = screen.getByRole('button', { name: 'Eliminar rol' })
    origen.focus()

    rerender(vista(true))
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    rerender(vista(false))

    expect(origen).toHaveFocus()
  })
})

describe('ConfirmDialog · foco retenido', () => {
  it('Tab y Shift+Tab no salen del diálogo', () => {
    dialogo()
    const cancelar = screen.getByRole('button', { name: 'Cancelar' })
    const confirmar = screen.getByRole('button', { name: 'Dar de baja' })

    fireEvent.keyDown(cancelar, { key: 'Tab', shiftKey: true })
    expect(confirmar).toHaveFocus()
    fireEvent.keyDown(confirmar, { key: 'Tab' })
    expect(cancelar).toHaveFocus()
  })
})

describe('ConfirmDialog · petición en curso', () => {
  it('bloqueado, no se cancela con Escape ni con el botón y retiene el foco', () => {
    const props = dialogo({ procesando: true, bloqueado: true })

    const caja = screen.getByRole('alertdialog')
    expect(caja).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    fireEvent.keyDown(caja, { key: 'Escape' })
    fireEvent.keyDown(caja, { key: 'Tab' })

    expect(props.onCancelar).not.toHaveBeenCalled()
    expect(caja).toHaveFocus()
  })

  it('sin pedirlo, procesar no impide cancelar', () => {
    const props = dialogo({ procesando: true })

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })

    expect(props.onCancelar).toHaveBeenCalledOnce()
  })
})
