import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CLAVE_FILAS, elegirFilasPorPagina } from './filasPorPagina'
import { Paginador } from './Paginador'
import { usePaginaEnPantalla } from './usePaginacion'

const filas = (n: number) => Array.from({ length: n }, (_, i) => `fila ${i + 1}`)

function Lista({ datos, filtro = '' }: { datos: string[] | undefined; filtro?: string }) {
  const { visibles, pagina, total, irA, irAFila } = usePaginaEnPantalla(datos, filtro)
  return (
    <>
      <ul>
        {visibles.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <button type="button" onClick={() => irAFila(datos?.indexOf('fila 34') ?? -1)}>
        Ir a la 34
      </button>
      <button type="button" onClick={() => irAFila(-1)}>
        Ir a una que no está
      </button>
      <Paginador pagina={pagina} total={total} onCambio={irA} />
    </>
  )
}

const visibles = () => screen.queryAllByRole('listitem').map((li) => li.textContent)
const rango = () => screen.getByRole('navigation', { name: 'Paginación' }).firstChild?.textContent
const boton = (name: string) => screen.getByRole('button', { name })
const pulsar = (name: string) => fireEvent.click(boton(name))
const selector = () => screen.getByRole('combobox', { name: 'Filas por página' })
const elegir = (n: number) => fireEvent.change(selector(), { target: { value: String(n) } })

afterEach(() => {
  vi.restoreAllMocks()
  elegirFilasPorPagina(10)
  localStorage.clear()
})

describe('Paginador', () => {
  it('muestra el rango y salta a primera, anterior, siguiente y última', () => {
    render(<Lista datos={filas(101)} />)
    expect(rango()).toBe('1–10 de 101')

    pulsar('Siguiente')
    expect(rango()).toBe('11–20 de 101')
    pulsar('Última página')
    expect(rango()).toBe('101–101 de 101')
    expect(visibles()).toEqual(['fila 101'])
    pulsar('Anterior')
    expect(rango()).toBe('91–100 de 101')
    pulsar('Primera página')
    expect(rango()).toBe('1–10 de 101')
  })

  it('el rango se anuncia sin interrumpir', () => {
    render(<Lista datos={filas(11)} />)

    expect(screen.getByText('1–10 de 11')).toHaveAttribute('aria-live', 'polite')
  })

  it('en los extremos el botón queda desactivado sin perder el foco', () => {
    render(<Lista datos={filas(15)} />)
    boton('Siguiente').focus()

    pulsar('Siguiente')

    expect(boton('Siguiente')).toHaveFocus()
    expect(boton('Siguiente')).toHaveAttribute('aria-disabled', 'true')
    pulsar('Siguiente')
    expect(rango()).toBe('11–15 de 15')
    expect(boton('Anterior')).toHaveAttribute('aria-disabled', 'false')
  })

  it('con una sola página se ve el total; sin filas no se pinta', () => {
    const { rerender } = render(<Lista datos={filas(3)} />)
    expect(rango()).toBe('1–3 de 3')
    expect(boton('Siguiente')).toHaveAttribute('aria-disabled', 'true')

    rerender(<Lista datos={[]} />)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})

describe('filas por página', () => {
  it('por defecto son 10, se puede elegir 25 o 50 y se recuerda', () => {
    const { unmount } = render(<Lista datos={filas(101)} />)
    expect(visibles()).toHaveLength(10)

    elegir(25)
    expect(visibles()).toHaveLength(25)
    expect(localStorage.getItem(CLAVE_FILAS)).toBe('25')

    unmount()
    render(<Lista datos={filas(101)} />)
    expect(selector()).toHaveValue('25')
  })

  it.each(['abc', '7', '1000', '', '{}'])('lo guardado «%s» no vale: quedan 10', (basura) => {
    localStorage.setItem(CLAVE_FILAS, basura)
    render(<Lista datos={filas(60)} />)

    expect(visibles()).toHaveLength(10)
  })

  it('si el navegador no deja leer ni guardar, se puede elegir igual', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('lleno')
    })
    render(<Lista datos={filas(60)} />)
    expect(visibles()).toHaveLength(10)

    elegir(50)

    expect(visibles()).toHaveLength(50)
    vi.restoreAllMocks()
  })

  it('cambiar el tamaño deja a la vista la primera fila que se veía', () => {
    render(<Lista datos={filas(101)} />)
    pulsar('Siguiente')
    pulsar('Siguiente')
    pulsar('Siguiente') // 31–40

    elegir(25)
    expect(rango()).toBe('26–50 de 101')
    elegir(10)
    expect(rango()).toBe('21–30 de 101')
  })
})

describe('usePaginaEnPantalla', () => {
  it('cambiar el filtro vuelve a la primera página', () => {
    const { rerender } = render(<Lista datos={filas(40)} filtro="activos" />)
    pulsar('Última página')

    rerender(<Lista datos={filas(30)} filtro="todos" />)

    expect(rango()).toBe('1–10 de 30')
  })

  it('un refresco de los datos no cambia la página', () => {
    const { rerender } = render(<Lista datos={filas(40)} />)
    pulsar('Siguiente')

    rerender(<Lista datos={filas(41)} />)
    rerender(<Lista datos={undefined} />)
    rerender(<Lista datos={filas(40)} />)

    expect(rango()).toBe('11–20 de 40')
  })

  it('al borrar la última fila de la página pasa a la anterior y se queda ahí', () => {
    const { rerender } = render(<Lista datos={filas(21)} />)
    pulsar('Última página')

    rerender(<Lista datos={filas(20)} />)
    expect(rango()).toBe('11–20 de 20')

    rerender(<Lista datos={filas(30)} />)
    expect(rango()).toBe('11–20 de 30')
  })

  it('salta a la página de una fila concreta', () => {
    render(<Lista datos={filas(40)} />)

    pulsar('Ir a la 34')
    expect(rango()).toBe('31–40 de 40')
    pulsar('Ir a una que no está')
    expect(rango()).toBe('31–40 de 40')
  })
})
