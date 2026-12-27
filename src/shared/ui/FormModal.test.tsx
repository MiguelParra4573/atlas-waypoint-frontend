import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormModal } from './FormModal'
import type { NombreIcono } from './iconos'

type PropsModal = Parameters<typeof FormModal>[0]
/** Un texto propio va siempre con su icono, como exige FormModal. */
type Extra = Partial<Omit<PropsModal, 'textoGuardar' | 'iconoGuardar'>> &
  ({ textoGuardar?: undefined } | { textoGuardar: string; iconoGuardar: NombreIcono })

function montar(extra: Extra = {}) {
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
    const { onGuardar } = montar({ textoGuardar: 'Crear vehículo', iconoGuardar: 'crear' })

    fireEvent.click(screen.getByRole('button', { name: 'Crear vehículo' }))

    expect(onGuardar).toHaveBeenCalledOnce()
  })

  it.each<[string, Extra, string, string]>([
    ['por defecto, disquete', {}, 'Guardar', 'i-save'],
    [
      'con texto propio, el que se le pida',
      { textoGuardar: 'Asignar', iconoGuardar: 'asignar' },
      'Asignar',
      'i-link',
    ],
    ['mientras guarda, lo conserva', { guardando: true }, 'Guardando…', 'i-save'],
  ])('el icono de Guardar: %s', (_, extra, nombre, clase) => {
    montar(extra)

    expect(screen.getByRole('button', { name: nombre }).querySelector('.i')).toHaveClass(clase)
    expect(screen.getByRole('button', { name: 'Cancelar' }).querySelector('.i')).toHaveClass('i-x')
  })

  it('mientras guarda no vuelve a enviar y lo indica', () => {
    const { onGuardar } = montar({ guardando: true })

    const boton = screen.getByRole('button', { name: 'Guardando…' })
    expect(boton).toBeDisabled()
    fireEvent.submit(screen.getByRole('dialog'))
    expect(onGuardar).not.toHaveBeenCalled()
  })

  it('Cancelar, la X y Escape cierran', () => {
    const { onCerrar } = montar()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    fireEvent.keyDown(screen.getByLabelText('Placa'), { key: 'Escape' })

    expect(onCerrar).toHaveBeenCalledTimes(3)
  })

  it('el clic en el velo no cierra ni saca el foco de la ventana', () => {
    const { onCerrar } = montar()
    const velo = document.querySelector('.modal__velo')!

    const siguio = fireEvent.mouseDown(velo)
    fireEvent.click(velo)

    expect(siguio).toBe(false)
    expect(onCerrar).not.toHaveBeenCalled()
  })

  it('es modal y Tab no sale de la ventana', () => {
    montar()
    const dialogo = screen.getByRole('dialog')
    const primero = screen.getByRole('button', { name: 'Cerrar' })
    const ultimo = screen.getByRole('button', { name: 'Guardar' })
    expect(dialogo).toHaveAttribute('aria-modal', 'true')

    fireEvent.keyDown(dialogo, { key: 'Tab' })
    expect(primero).toHaveFocus()
    fireEvent.keyDown(primero, { key: 'Tab', shiftKey: true })
    expect(ultimo).toHaveFocus()
    fireEvent.keyDown(ultimo, { key: 'Tab' })
    expect(primero).toHaveFocus()
    dialogo.focus()
    fireEvent.keyDown(dialogo, { key: 'Tab', shiftKey: true })
    expect(ultimo).toHaveFocus()
  })

  it('el ciclo de Tab ignora los botones deshabilitados', () => {
    montar({ guardarDeshabilitado: true })
    const cancelar = screen.getByRole('button', { name: 'Cancelar' })

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab', shiftKey: true })

    expect(cancelar).toHaveFocus()
  })

  it.each([
    ['devuelve el foco al botón que la abrió', false, true],
    ['no devuelve el foco a un botón que quedó deshabilitado', true, false],
  ])('al cerrar %s', (_, deshabilitado, vuelve) => {
    const vista = (abierto: boolean) => (
      <>
        <button type="button" disabled={!abierto && deshabilitado}>
          Nuevo
        </button>
        <FormModal abierto={abierto} titulo="T" onCerrar={vi.fn()} onGuardar={vi.fn()}>
          <input aria-label="Placa" />
        </FormModal>
      </>
    )
    const { rerender } = render(vista(false))
    const origen = screen.getByRole('button', { name: 'Nuevo' })
    origen.focus()

    rerender(vista(true))
    expect(screen.getByRole('dialog')).toHaveFocus()
    rerender(vista(false))

    expect(document.activeElement === origen).toBe(vuelve)
  })

  it('muestra el error general', () => {
    montar({ error: 'No se pudo guardar' })

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar')
  })
})

describe('FormModal ancha', () => {
  it('solo ensancha la ventana cuando se pide', () => {
    montar()
    expect(screen.getByRole('dialog')).not.toHaveClass('modal--ancha')
  })

  it('con `ancha` usa la variante ancha', () => {
    montar({ ancha: true })
    expect(screen.getByRole('dialog')).toHaveClass('modal', 'modal--ancha')
  })
})
