import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useErroresEnLinea } from '../validacion/useErroresEnLinea'
import { Combobox, type Opcion } from './Combobox'
import { Field } from './Field'
import { Modal } from './Modal'

const PLACAS: Opcion[] = [
  { valor: '1', etiqueta: 'PBA-0001', detalle: 'Camión' },
  { valor: '2', etiqueta: 'PBA-0002', detalle: 'Furgoneta' },
  { valor: '3', etiqueta: 'PBA-0003', detalle: 'Camión', deshabilitada: true },
  { valor: '4', etiqueta: 'GYE-1234', detalle: 'Moto' },
]

type Extra = Partial<ComponentProps<typeof Combobox<Opcion>>> & { inicial?: string }

function Campo({ inicial = '', alCambiar, opciones = PLACAS, requerido, onBlur, ...resto }: Extra) {
  const [valor, setValor] = useState<string | null>(inicial)
  const enLinea = useErroresEnLinea({ vehiculo: valor ? null : 'Elige un vehículo' })
  return (
    <Field etiqueta="Vehículo" requerido={requerido ?? false} error={enLinea.error('vehiculo')}>
      {(p) => (
        <Combobox
          {...p}
          {...resto}
          requerido={requerido}
          opciones={opciones}
          valor={valor}
          alCambiar={(o) => {
            setValor(o?.valor ?? null)
            alCambiar?.(o)
          }}
          onBlur={() => {
            enLinea.tocar('vehiculo')
            onBlur?.()
          }}
        />
      )}
    </Field>
  )
}

function montar(props: Extra = {}) {
  const alCambiar = vi.fn()
  const onBlur = vi.fn()
  const vista = render(
    <>
      <Campo alCambiar={alCambiar} onBlur={onBlur} {...props} />
      <button type="button">Fuera</button>
    </>,
  )
  return { alCambiar, onBlur, ...vista }
}

const campo = () => screen.getByRole<HTMLInputElement>('combobox', { name: /Vehículo/ })
const opciones = () => screen.queryAllByRole('option')
const nombres = () => opciones().map((o) => o.textContent)
const activa = () => {
  const id = campo().getAttribute('aria-activedescendant')
  return id ? document.getElementById(id)?.textContent : null
}
const tecla = (key: string, extra: object = {}) => fireEvent.keyDown(campo(), { key, ...extra })
const escribir = (value: string) => fireEvent.change(campo(), { target: { value } })
const enfocar = (elemento: HTMLElement) => act(() => elemento.focus())
const salir = () => enfocar(screen.getByRole('button', { name: 'Fuera' }))
const abierta = () => screen.queryByRole('listbox') !== null

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('Combobox · abrir y accesibilidad', () => {
  it('cerrado muestra la etiqueta elegida y los atributos del campo', () => {
    montar({ inicial: '2', requerido: true })

    expect(campo()).toHaveValue('PBA-0002')
    expect(campo()).toHaveAttribute('aria-expanded', 'false')
    expect(campo()).toHaveAttribute('aria-autocomplete', 'list')
    expect(campo()).toHaveAttribute('aria-required', 'true')
    expect(campo()).not.toHaveAttribute('aria-controls')
    expect(abierta()).toBe(false)
  })

  it('tomar el foco no la abre; un clic sí, con la lista nombrada y enlazada', () => {
    montar()

    enfocar(campo())
    expect(abierta()).toBe(false)
    fireEvent.click(campo())

    const lista = screen.getByRole('listbox', { name: 'Vehículo' })
    expect(campo()).toHaveAttribute('aria-expanded', 'true')
    expect(campo()).toHaveAttribute('aria-controls', lista.id)
    expect(within(lista).getAllByRole('option')).toHaveLength(4)
    expect(screen.getByRole('option', { name: /PBA-0003/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('con un valor elegido se ven todas, con la elegida marcada y activa', () => {
    montar({ inicial: '2' })

    fireEvent.click(campo())

    expect(opciones()).toHaveLength(4)
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('PBA-0002')
    expect(activa()).toContain('PBA-0002')
    expect(campo().selectionStart).toBe(0)
    expect(campo().selectionEnd).toBe('PBA-0002'.length)
  })

  it('el botón de la flecha abre y cierra, y no entra en el orden del Tab', () => {
    montar()
    const boton = screen.getByRole('button', { name: 'Mostrar opciones' })

    fireEvent.click(boton)
    expect(abierta()).toBe(true)
    expect(campo()).toHaveFocus()
    fireEvent.click(boton)

    expect(abierta()).toBe(false)
    expect(boton).toHaveAttribute('tabindex', '-1')
  })

  it('anuncia cuántos resultados hay, con espera', () => {
    vi.useFakeTimers()
    montar()
    const aviso = () => screen.getByRole('status').textContent

    escribir('pba')
    expect(aviso()).toBe('')
    act(() => vi.advanceTimersByTime(500))
    expect(aviso()).toBe('3 resultados')
    escribir('gye')
    act(() => vi.advanceTimersByTime(500))
    expect(aviso()).toBe('1 resultado')
    escribir('zzz')
    act(() => vi.advanceTimersByTime(500))
    expect(aviso()).toBe('Sin resultados')
    tecla('Escape')
    expect(aviso()).toBe('')
  })
})

describe('Combobox · filtro', () => {
  it('encuentra sin guiones y resalta sin convertir el texto en HTML', () => {
    montar({ opciones: [...PLACAS, { valor: '9', etiqueta: '<b>PBA</b>-0009' }] })

    escribir('pba0002')

    expect(nombres()).toEqual(['PBA-0002Furgoneta'])
    expect(screen.getByRole('option').querySelector('mark')).toHaveTextContent('PBA-0002')
    escribir('<b>')
    expect(screen.getByRole('option')).toHaveTextContent('<b>PBA</b>-0009')
    expect(screen.getByRole('option').querySelector('b')).toBeNull()
  })

  it('busca también en el detalle, por palabras en cualquier orden', () => {
    montar()

    escribir('camion 0001')

    expect(nombres()).toEqual(['PBA-0001Camión'])
  })

  it('sin resultados lo dice y no deja ninguna activa', () => {
    montar()

    escribir('xyz')

    expect(screen.getByText('Sin resultados')).toBeVisible()
    expect(campo()).not.toHaveAttribute('aria-activedescendant')
    tecla('ArrowDown')
    expect(campo()).not.toHaveAttribute('aria-activedescendant')
  })

  it('el texto del vacío se puede cambiar', () => {
    montar({ opciones: [], textoVacio: 'No hay vehículos libres' })

    fireEvent.click(campo())

    expect(screen.getByText('No hay vehículos libres')).toBeVisible()
  })
})

describe('Combobox · teclado', () => {
  it('las flechas abren, recorren saltando las deshabilitadas y dan la vuelta', () => {
    montar()

    tecla('ArrowDown')
    expect(activa()).toContain('PBA-0001')
    tecla('ArrowDown')
    tecla('ArrowDown')
    expect(activa()).toContain('GYE-1234')
    tecla('ArrowDown')
    expect(activa()).toContain('PBA-0001')
    tecla('ArrowUp')
    expect(activa()).toContain('GYE-1234')
    tecla('ArrowUp')
    expect(activa()).toContain('PBA-0002')
  })

  it('ArrowUp con la lista cerrada empieza por la última', () => {
    montar()

    tecla('ArrowUp')

    expect(activa()).toContain('GYE-1234')
  })

  it('Alt+flecha abre sin marcar nada y cierra', () => {
    montar()

    tecla('ArrowDown', { altKey: true })
    expect(abierta()).toBe(true)
    expect(activa()).toBeNull()
    tecla('ArrowUp', { altKey: true })
    expect(abierta()).toBe(false)
  })

  it('Inicio y Fin van a los extremos solo con la lista abierta', () => {
    montar()
    expect(tecla('Home')).toBe(true)

    tecla('ArrowDown')
    expect(tecla('End')).toBe(false)
    expect(activa()).toContain('GYE-1234')
    tecla('Home')
    expect(activa()).toContain('PBA-0001')
  })

  it('al escribir no elige por su cuenta; con flecha y Enter sí', () => {
    const { alCambiar } = montar()
    enfocar(campo())

    escribir('gye')
    expect(activa()).toBeNull()
    expect(tecla('Enter')).toBe(false)
    expect(alCambiar).not.toHaveBeenCalled()
    tecla('ArrowDown')
    expect(tecla('Enter')).toBe(false)

    expect(alCambiar).toHaveBeenCalledExactlyOnceWith(PLACAS[3])
    expect(campo()).toHaveValue('GYE-1234')
    expect(abierta()).toBe(false)
    expect(campo()).toHaveFocus()
  })

  it('cerrada, Enter y Escape siguen su camino', () => {
    montar()

    expect(tecla('Enter')).toBe(true)
    expect(tecla('Escape')).toBe(true)
  })

  it('Tab cierra sin elegir y sin impedir el cambio de foco', () => {
    const { alCambiar } = montar()
    tecla('ArrowDown')

    expect(tecla('Tab')).toBe(true)

    expect(abierta()).toBe(false)
    expect(alCambiar).not.toHaveBeenCalled()
  })

  it.each([{ isComposing: true }, { keyCode: 229 }])(
    'no toca las teclas mientras se compone un carácter: %o',
    (extra) => {
      const { alCambiar } = montar()
      tecla('ArrowDown')

      expect(tecla('Enter', extra)).toBe(true)

      expect(alCambiar).not.toHaveBeenCalled()
      expect(abierta()).toBe(true)
    },
  )
})

describe('Combobox · ratón y salida', () => {
  it('elige con un clic sin sacar el foco del campo', () => {
    const { alCambiar, onBlur } = montar()
    enfocar(campo())
    fireEvent.click(campo())
    const opcion = screen.getByRole('option', { name: /PBA-0002/ })

    expect(fireEvent.mouseDown(opcion)).toBe(false)
    fireEvent.pointerDown(opcion)
    fireEvent.click(opcion)

    expect(alCambiar).toHaveBeenCalledExactlyOnceWith(PLACAS[1])
    expect(campo()).toHaveValue('PBA-0002')
    expect(abierta()).toBe(false)
    expect(onBlur).not.toHaveBeenCalled()
  })

  it('una deshabilitada no se puede elegir', () => {
    const { alCambiar } = montar()
    fireEvent.click(campo())

    fireEvent.click(screen.getByRole('option', { name: /PBA-0003/ }))

    expect(alCambiar).not.toHaveBeenCalled()
    expect(abierta()).toBe(true)
  })

  it('al salir descarta lo escrito a medias, vuelve la etiqueta y avisa', () => {
    const { alCambiar, onBlur } = montar({ inicial: '2' })
    enfocar(campo())
    escribir('gy')

    salir()

    expect(campo()).toHaveValue('PBA-0002')
    expect(abierta()).toBe(false)
    expect(alCambiar).not.toHaveBeenCalled()
    expect(onBlur).toHaveBeenCalledOnce()
  })

  it('con useErroresEnLinea el error sale al salir sin elegir', () => {
    montar()
    enfocar(campo())
    expect(campo()).not.toHaveAttribute('aria-invalid')

    salir()

    expect(campo()).toHaveAttribute('aria-invalid', 'true')
    expect(campo()).toHaveAccessibleDescription('Elige un vehículo')
  })

  it('un clic fuera cierra aunque el foco no se mueva', () => {
    montar()
    enfocar(campo())
    fireEvent.click(campo())

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fuera' }))

    expect(abierta()).toBe(false)
  })

  it('limpiar avisa con null, deja el foco en el campo y no abre', () => {
    const { alCambiar, onBlur } = montar({ inicial: '2' })
    const limpiar = screen.getByRole('button', { name: 'Limpiar selección' })
    enfocar(limpiar)

    fireEvent.click(limpiar)

    expect(alCambiar).toHaveBeenCalledExactlyOnceWith(null)
    expect(campo()).toHaveValue('')
    expect(campo()).toHaveFocus()
    expect(abierta()).toBe(false)
    expect(onBlur).not.toHaveBeenCalled()
    expect(limpiar).not.toBeInTheDocument()
  })

  it('obligatorio o sin valor no ofrece limpiar', () => {
    montar({ inicial: '2', requerido: true })

    expect(screen.queryByRole('button', { name: 'Limpiar selección' })).not.toBeInTheDocument()
  })

  it('un valor que no está en la lista deja el campo vacío y se puede limpiar', () => {
    montar({ inicial: 'borrado' })

    expect(campo()).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Limpiar selección' })).toBeInTheDocument()
    fireEvent.click(campo())
    expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument()
    expect(activa()).toBeNull()
  })

  it('deshabilitado no se abre', () => {
    montar({ inicial: '2', deshabilitado: true })

    fireEvent.click(campo())
    tecla('ArrowDown')

    expect(campo()).toBeDisabled()
    expect(campo()).toHaveValue('PBA-0002')
    expect(screen.getByRole('button', { name: 'Mostrar opciones' })).toBeDisabled()
    expect(abierta()).toBe(false)
  })
})

describe('Combobox · carga y error', () => {
  it('mientras carga lo dice en el campo y en la lista', () => {
    montar({ opciones: [], cargando: true })
    expect(campo()).toHaveAttribute('placeholder', 'Cargando…')

    fireEvent.click(campo())

    expect(screen.getByText('Cargando…', { selector: '.combobox__estado span' })).toBeVisible()
    expect(screen.queryByText('Sin resultados')).not.toBeInTheDocument()
  })

  it('con error muestra el mensaje y reintenta con el botón o con Enter', () => {
    const alReintentar = vi.fn()
    montar({ error: 'No se pudo cargar', alReintentar })
    fireEvent.click(campo())

    expect(opciones()).toHaveLength(0)
    const boton = screen.getByRole('button', { name: 'Reintentar' })
    expect(boton).toHaveAttribute('tabindex', '-1')
    fireEvent.click(boton)
    expect(tecla('Enter')).toBe(false)

    expect(alReintentar).toHaveBeenCalledTimes(2)
    expect(abierta()).toBe(true)
  })
})

describe('Combobox · listas largas', () => {
  const muchas = Array.from({ length: 1000 }, (_, i) => ({
    valor: String(i),
    etiqueta: `Vehículo ${i}`,
  }))

  it('pinta solo 100, lo dice y sigue encontrando el resto', () => {
    montar({ opciones: muchas })

    fireEvent.click(campo())
    expect(opciones()).toHaveLength(100)
    expect(screen.getByText('Mostrando 100 de 1000. Escribe para ver más.')).toBeVisible()
    escribir('999')

    expect(nombres()).toEqual(['Vehículo 999'])
  })

  it('la elegida está aunque quede más allá del tope', () => {
    montar({ opciones: muchas, inicial: '900' })

    fireEvent.click(campo())

    expect(opciones()).toHaveLength(100)
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Vehículo 900')
    expect(activa()).toBe('Vehículo 900')
  })

  it('al abrir centra la elegida y después la sigue con las flechas', () => {
    const scroll = new WeakMap<Element, number>()
    vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function (this: Element) {
      return scroll.get(this) ?? 0
    })
    vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation(function (
      this: Element,
      v: number,
    ) {
      scroll.set(this, v)
    })
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(220)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(44)
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return [...(this.parentElement?.children ?? [])].indexOf(this) * 44
    })
    montar({ opciones: muchas, inicial: '50' })

    fireEvent.click(campo())
    const lista = screen.getByRole('listbox')
    expect(lista.scrollTop).toBe(50 * 44 - (220 - 44) / 2)
    tecla('End')
    expect(lista.scrollTop).toBe(100 * 44 - 220)
    tecla('Home')
    expect(lista.scrollTop).toBe(0)
  })
})

describe('Combobox · posición', () => {
  function medir(yCampo: number, alturaVisible?: number) {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200)
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(200)
    vi.stubGlobal('innerHeight', 700)
    vi.stubGlobal('innerWidth', 390)
    if (alturaVisible) {
      vi.stubGlobal('visualViewport', {
        offsetTop: 0,
        offsetLeft: 0,
        width: 390,
        height: alturaVisible,
        addEventListener: () => {},
        removeEventListener: () => {},
      })
    }
    montar()
    const rect = vi
      .spyOn(campo(), 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(16, yCampo, 358, 40))
    fireEvent.click(campo())
    return { rect, panel: screen.getByRole('listbox').parentElement as HTMLElement }
  }

  it('va debajo si cabe, con el ancho del campo', () => {
    const { panel } = medir(100)

    expect(panel.style).toMatchObject({ top: '144px', left: '16px', width: '358px' })
  })

  it('va arriba si no cabe debajo', () => {
    const { panel } = medir(600)

    expect(panel.style.top).toBe('396px')
  })

  it('cuenta solo lo que deja visible el teclado del celular', () => {
    const { panel } = medir(300, 400)

    expect(panel.style.top).toBe('96px')
    expect(panel.style.maxHeight).toBe('288px')
  })

  it('sigue al campo al desplazar y se cierra si deja de verse', () => {
    const { rect, panel } = medir(100)

    rect.mockReturnValue(new DOMRect(16, 60, 358, 40))
    fireEvent.scroll(window)
    expect(panel.style.top).toBe('104px')
    rect.mockReturnValue(new DOMRect(16, -100, 358, 40))
    fireEvent.scroll(window)

    expect(abierta()).toBe(false)
  })
})

describe('Combobox · dentro de una ventana', () => {
  function enVentana() {
    const onCerrar = vi.fn()
    const onEnviar = vi.fn()
    const alCambiar = vi.fn()
    render(
      <Modal abierto titulo="Asignar" onCerrar={onCerrar} onEnviar={onEnviar}>
        <div className="modal__cuerpo">
          <Campo alCambiar={alCambiar} />
        </div>
        <div className="modal__pie">
          <button type="submit">Guardar</button>
        </div>
      </Modal>,
    )
    enfocar(campo())
    return { onCerrar, onEnviar, alCambiar }
  }

  it('la lista va en el diálogo, fuera del cuerpo que la recortaría', () => {
    enVentana()

    fireEvent.click(campo())

    const lista = screen.getByRole('listbox')
    expect(lista.closest('[role="dialog"]')).not.toBeNull()
    expect(lista.closest('.modal__cuerpo')).toBeNull()
  })

  it('el primer Escape cierra solo la lista y el segundo la ventana', () => {
    const { onCerrar } = enVentana()
    tecla('ArrowDown')

    tecla('Escape')
    expect(abierta()).toBe(false)
    expect(onCerrar).not.toHaveBeenCalled()
    tecla('Escape')

    expect(onCerrar).toHaveBeenCalledOnce()
  })

  it('Enter con la lista abierta elige y no envía', () => {
    const { onEnviar, alCambiar } = enVentana()
    tecla('ArrowDown')

    expect(tecla('Enter')).toBe(false)

    expect(alCambiar).toHaveBeenCalledOnce()
    expect(onEnviar).not.toHaveBeenCalled()
  })

  it('pulsar la flecha, una opción o limpiar no envía el formulario', () => {
    const { onEnviar } = enVentana()

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar opciones' }))
    fireEvent.click(screen.getByRole('option', { name: /PBA-0001/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar selección' }))

    expect(onEnviar).not.toHaveBeenCalled()
  })

  it('el foco sigue retenido: desde el último botón, Tab vuelve al primero', () => {
    enVentana()
    fireEvent.click(campo())
    const guardar = screen.getByRole('button', { name: 'Guardar' })
    act(() => guardar.focus())

    fireEvent.keyDown(guardar, { key: 'Tab' })

    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
  })
})
