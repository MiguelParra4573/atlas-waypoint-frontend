import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MenuAcciones } from './MenuAcciones'

function montar() {
  const sesiones = vi.fn()
  const baja = vi.fn()
  render(
    <>
      <div className="tabla">
        <MenuAcciones
          etiqueta="Más acciones de Ana"
          acciones={[
            { texto: 'Sesiones', icono: 'sesiones', onElegir: sesiones },
            { texto: 'Desactivar', icono: 'darDeBaja', peligro: true, onElegir: baja },
          ]}
        />
      </div>
      <p>Fuera</p>
    </>,
  )
  return { sesiones, baja }
}

const boton = () => screen.getByRole('button', { name: 'Más acciones de Ana' })
const item = (name: string) => screen.getByRole('menuitem', { name })
const tecla = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key })

describe('MenuAcciones', () => {
  it('abre fuera de la tabla con el foco en la primera acción', () => {
    montar()

    fireEvent.click(boton())

    expect(boton()).toHaveAttribute('aria-expanded', 'true')
    expect(item('Sesiones')).toHaveFocus()
    expect(screen.getByRole('menu').closest('.tabla')).toBeNull()
  })

  it('las flechas mueven el foco y Escape cierra y vuelve al botón', () => {
    montar()
    fireEvent.keyDown(boton(), { key: 'ArrowUp' })
    expect(item('Desactivar')).toHaveFocus()

    tecla('ArrowDown')
    expect(item('Sesiones')).toHaveFocus()
    tecla('End')
    expect(item('Desactivar')).toHaveFocus()
    tecla('Escape')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(boton()).toHaveFocus()
  })

  it('un clic fuera cierra; pulsar dentro del menú no', () => {
    montar()
    fireEvent.click(boton())

    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.pointerDown(screen.getByText('Fuera'))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('elegir ejecuta la acción, cierra y deja el foco en el botón', () => {
    const { sesiones, baja } = montar()
    fireEvent.click(boton())

    fireEvent.click(item('Sesiones'))

    expect(sesiones).toHaveBeenCalledOnce()
    expect(baja).not.toHaveBeenCalled()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(boton()).toHaveFocus()
  })
})
