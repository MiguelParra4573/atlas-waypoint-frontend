import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SidePanel } from './SidePanel'

function panel(extra: Partial<Parameters<typeof SidePanel>[0]> = {}) {
  const props = { onCerrar: vi.fn(), onGuardar: vi.fn() }
  render(
    <SidePanel abierto titulo="Nuevo vehículo" seccion="Flota · Vehículos" {...props} {...extra}>
      <input aria-label="Placa" />
    </SidePanel>,
  )
  return props
}

describe('SidePanel', () => {
  it('cerrado no pinta nada', () => {
    panel({ abierto: false })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('abierto muestra título, sección y cuerpo, y toma el foco', () => {
    panel({ nota: 'Se registra en Auditoría' })

    const dialogo = screen.getByRole('dialog', { name: 'Nuevo vehículo' })
    expect(dialogo).toHaveFocus()
    expect(screen.getByText('Flota · Vehículos')).toBeInTheDocument()
    expect(screen.getByLabelText('Placa')).toBeInTheDocument()
    expect(screen.getByText('Se registra en Auditoría')).toBeInTheDocument()
  })

  it('Guardar envía el formulario', () => {
    const { onGuardar } = panel({ textoGuardar: 'Crear vehículo' })

    fireEvent.click(screen.getByRole('button', { name: 'Crear vehículo' }))

    expect(onGuardar).toHaveBeenCalledOnce()
  })

  it('mientras guarda no vuelve a enviar y lo indica', () => {
    const { onGuardar } = panel({ guardando: true })

    const boton = screen.getByRole('button', { name: 'Guardando…' })
    expect(boton).toBeDisabled()
    fireEvent.submit(screen.getByRole('dialog'))
    expect(onGuardar).not.toHaveBeenCalled()
  })

  it('Cancelar, la X, el velo y Escape cierran', () => {
    const { onCerrar } = panel()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    fireEvent.keyDown(screen.getByLabelText('Placa'), { key: 'Escape' })
    fireEvent.click(document.querySelector('.panel__velo')!)

    expect(onCerrar).toHaveBeenCalledTimes(4)
  })

  it('muestra el error general', () => {
    panel({ error: 'No se pudo guardar' })

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar')
  })
})
