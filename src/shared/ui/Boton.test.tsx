import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Boton, EnlaceBoton } from './Boton'

describe('Boton', () => {
  it('pinta un icono decorativo que no cambia el nombre ni el texto', () => {
    render(<Boton icono="crear">Nuevo centro</Boton>)

    const boton = screen.getByRole('button', { name: 'Nuevo centro' })
    expect(boton).toHaveTextContent(/^Nuevo centro$/)
    expect(boton.querySelector('.i')).toHaveClass('i-plus')
    expect(boton.querySelector('.i')).toHaveAttribute('aria-hidden', 'true')
  })

  it('por defecto es secundario y type="button"', () => {
    render(<Boton icono="editar">Editar</Boton>)

    const boton = screen.getByRole('button', { name: 'Editar' })
    expect(boton).toHaveAttribute('type', 'button')
    expect(boton).toHaveClass('a-btn', 'a-btn--secondary')
    expect(boton).not.toHaveAttribute('title')
  })

  it('aplica variante, tamaño y clases propias', () => {
    render(
      <Boton icono="eliminar" variante="peligro" tamano="sm" className="extra" type="submit">
        Borrar
      </Boton>,
    )

    const boton = screen.getByRole('button', { name: 'Borrar' })
    expect(boton).toHaveClass('a-btn', 'a-btn--danger', 'a-btn--sm', 'extra')
    expect(boton).toHaveAttribute('type', 'submit')
  })

  it('reenvía la ref y los atributos nativos', () => {
    const ref = createRef<HTMLButtonElement>()
    const alPulsar = vi.fn()
    render(
      <Boton icono="copiar" ref={ref} aria-describedby="ayuda" onClick={alPulsar}>
        Copiar
      </Boton>,
    )

    const boton = screen.getByRole('button', { name: 'Copiar' })
    fireEvent.click(boton)

    expect(ref.current).toBe(boton)
    expect(boton).toHaveAttribute('aria-describedby', 'ayuda')
    expect(alPulsar).toHaveBeenCalledOnce()
  })

  it('con aria-label lo repite como ayuda, salvo que traiga un title propio', () => {
    render(
      <>
        <Boton icono="editar" aria-label="Editar PBA-1234">
          Editar
        </Boton>
        <Boton icono="darDeBaja" aria-label="Dar de baja PBA-1234" title="Está activo" disabled>
          Dar de baja
        </Boton>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Editar PBA-1234' })).toHaveAttribute(
      'title',
      'Editar PBA-1234',
    )
    expect(screen.getByRole('button', { name: 'Dar de baja PBA-1234' })).toHaveAttribute(
      'title',
      'Está activo',
    )
  })

  it('«siguiente» pone la flecha después del texto', () => {
    render(<Boton icono="siguiente">Siguiente</Boton>)

    expect(screen.getByRole('button', { name: 'Siguiente' }).lastElementChild).toHaveClass(
      'i-right',
    )
  })

  it('EnlaceBoton es un enlace con el mismo aspecto', () => {
    render(
      <EnlaceBoton icono="descargar" href="#archivo" tamano="alto">
        Descargar plantilla
      </EnlaceBoton>,
    )

    const enlace = screen.getByRole('link', { name: 'Descargar plantilla' })
    expect(enlace).toHaveClass('a-btn', 'a-btn--secondary', 'a-btn--alto')
    expect(enlace.querySelector('.i')).toHaveClass('i-download')
  })
})
