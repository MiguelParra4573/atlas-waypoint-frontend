import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormModal } from './FormModal'

function montar(extra: Partial<Parameters<typeof FormModal>[0]> = {}) {
  const props = { onCerrar: vi.fn(), onGuardar: vi.fn() }
  render(
    <FormModal abierto titulo="Nuevo vehículo" seccion="Flota · Vehículos" {...props} {...extra}>
      <input aria-label="Placa" />
    </FormModal>,
  )
  return props
}

describe('FormModal', () => {
  it('cerrado no pinta nada', () => {
    montar({ abierto: false })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('abierto muestra título, sección y cuerpo, y toma el foco', () => {
    montar({ nota: 'Se registra en Auditoría' })

    const dialogo = screen.getByRole('dialog', { name: 'Nuevo vehículo' })
    expect(dialogo).toHaveFocus()
    expect(screen.getByText('Flota · Vehículos')).toBeInTheDocument()
    expect(screen.getByLabelText('Placa')).toBeInTheDocument()
    expect(screen.getByText('Se registra en Auditoría')).toBeInTheDocument()
  })

  it('Guardar envía el formulario', () => {
    const { onGuardar } = montar({ textoGuardar: 'Crear vehículo' })

    fireEvent.click(screen.getByRole('button', { name: 'Crear vehículo' }))

    expect(onGuardar).toHaveBeenCalledOnce()
  })

  it('mientras guarda no vuelve a enviar y lo indica', () => {
    const { onGuardar } = montar({ guardando: true })

    const boton = screen.getByRole('button', { name: 'Guardando…' })
    expect(boton).toBeDisabled()
    fireEvent.submit(screen.getByRole('dialog'))
    expect(onGuardar).not.toHaveBeenCalled()
  })

  it('Cancelar, la X, el velo y Escape cierran', () => {
    const { onCerrar } = montar()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    fireEvent.keyDown(screen.getByLabelText('Placa'), { key: 'Escape' })
    fireEvent.click(document.querySelector('.modal__velo')!)

    expect(onCerrar).toHaveBeenCalledTimes(4)
  })

  it('muestra el error general', () => {
    montar({ error: 'No se pudo guardar' })

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar')
  })
})
