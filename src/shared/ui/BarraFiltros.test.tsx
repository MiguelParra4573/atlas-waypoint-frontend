import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BarraFiltros } from './BarraFiltros'
import type { Filtro } from './filtros'
import { SinResultados } from './SinResultados'
import { useFiltros } from './useFiltros'

type Parametro = 'placa' | 'estado' | 'vehiculo' | 'desde' | 'hasta' | 'libre'

const FILTROS: Filtro<Parametro>[] = [
  { tipo: 'busqueda', param: 'placa', etiqueta: 'Buscar por placa' },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    opciones: [
      { valor: 'ACTIVE', etiqueta: 'Activo' },
      { valor: 'IDLE', etiqueta: 'Disponible' },
    ],
  },
  {
    tipo: 'lista',
    param: 'vehiculo',
    etiqueta: 'Vehículo',
    secundario: true,
    nombreDe: () => 'PBA-0001',
    // Como lo usaría `Combobox`: recibe los atributos del campo, el valor y cómo cambiarlo.
    control: ({ valor, alCambiar, ...campo }) => (
      <button type="button" {...campo} onClick={() => alCambiar('v1')}>
        {valor ?? 'Elegir'}
      </button>
    ),
  },
  { tipo: 'rango', desde: 'desde', hasta: 'hasta', etiqueta: 'Creada', secundario: true },
  { tipo: 'siNo', param: 'libre', etiqueta: 'Sin asignar', secundario: true },
]

function Pantalla() {
  const filtrado = useFiltros(FILTROS)
  return (
    <>
      <BarraFiltros
        filtrado={filtrado}
        etiqueta="Filtrar entregas"
        resultados={2}
        unidad={['entrega', 'entregas']}
      />
      <SinResultados
        filtrado={filtrado.hayFiltros}
        alLimpiar={filtrado.limpiar}
        sinCoincidencias="Nada coincide"
      >
        <p>Todavía no hay entregas</p>
      </SinResultados>
    </>
  )
}

function abrir(ruta = '/x') {
  const router = createMemoryRouter([{ path: '/x', element: <Pantalla /> }], {
    initialEntries: [ruta],
  })
  render(<RouterProvider router={router} />)
  return router
}

function enCelular() {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: consulta === '(max-width: 600px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const direccion = (router: ReturnType<typeof abrir>) => router.state.location.search
const boton = (nombre: string) => screen.getByRole('button', { name: nombre })

describe('BarraFiltros', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('deja a la vista la búsqueda y lo principal, y el resto en «Más filtros»', () => {
    abrir()

    expect(screen.getByRole('search', { name: 'Filtrar entregas' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar por placa' })).toBeInTheDocument()
    expect(screen.getByLabelText('Estado')).toBeInTheDocument()
    expect(screen.queryByLabelText('Sin asignar')).toBeNull()
    expect(screen.getByText('2 entregas')).toBeInTheDocument()

    fireEvent.click(boton('Más filtros'))

    expect(boton('Más filtros')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Sin asignar')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Creada' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vehículo' })).toBeInTheDocument()
  })

  it('cada control escribe su parámetro, y se cuentan los de «Más filtros»', async () => {
    const router = abrir()

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'IDLE' } })
    await waitFor(() => expect(direccion(router)).toBe('?estado=IDLE'))
    fireEvent.click(boton('Más filtros'))
    fireEvent.click(screen.getByRole('button', { name: 'Vehículo' }))
    fireEvent.click(screen.getByLabelText('Sin asignar'))
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })

    await waitFor(() =>
      expect(direccion(router)).toBe('?estado=IDLE&vehiculo=v1&libre=si&desde=2026-12-01'),
    )
    expect(boton('Más filtros (3)')).toBeInTheDocument()
  })

  it('con el año a medias no escribe la fecha', () => {
    const router = abrir()
    fireEvent.click(boton('Más filtros'))

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '0020-12-01' } })

    expect(direccion(router)).toBe('')
    expect(screen.getByLabelText('Desde')).toHaveValue('0020-12-01')
  })

  it('explica el rango imposible junto a la fecha final', () => {
    abrir('/x?desde=2026-12-31&hasta=2026-12-01')
    fireEvent.click(boton('Más filtros (1)'))

    expect(screen.getByRole('alert')).toHaveTextContent('La fecha final es anterior a la inicial.')
    expect(screen.getByLabelText('Hasta')).toHaveAttribute('aria-invalid', 'true')
  })

  it('las etiquetas se quitan una a una sin perder el foco', async () => {
    const router = abrir('/x?estado=IDLE&libre=si&otro=1')
    const lista = () => screen.getByRole('list', { name: 'Filtros aplicados' })
    expect(within(lista()).getAllByRole('listitem')).toHaveLength(2)

    await act(async () => {
      fireEvent.click(boton('Quitar filtro Estado: Disponible'))
    })

    expect(direccion(router)).toBe('?libre=si&otro=1')
    expect(boton('Quitar filtro Sin asignar')).toHaveFocus()
    await act(async () => {
      fireEvent.click(boton('Quitar filtro Sin asignar'))
    })
    expect(screen.getByRole('search')).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Limpiar todo' })).toBeNull()
  })

  it('«Limpiar todo» borra filtros y búsqueda, sin tocar lo ajeno', async () => {
    const router = abrir('/x?estado=IDLE&placa=PBA&otro=1')

    await act(async () => {
      fireEvent.click(boton('Limpiar todo'))
    })

    expect(direccion(router)).toBe('?otro=1')
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('distingue no tener datos de que nada coincida', async () => {
    const router = abrir()
    expect(screen.getByText('Todavía no hay entregas')).toBeInTheDocument()

    await act(async () => {
      await router.navigate('/x?estado=IDLE')
    })
    expect(screen.getByText('Nada coincide')).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(boton('Limpiar filtros'))
    })
    expect(screen.getByRole('search')).toHaveFocus()

    expect(direccion(router)).toBe('')
    expect(screen.getByText('Todavía no hay entregas')).toBeInTheDocument()
  })

  it('en el celular los filtros se abren en un panel con una salida clara', async () => {
    enCelular()
    const router = abrir('/x?estado=IDLE')
    expect(screen.queryByLabelText('Estado')).toBeNull()

    fireEvent.click(boton('Filtros (1)'))
    const panel = screen.getByRole('dialog', { name: 'Filtros' })
    fireEvent.change(within(panel).getByLabelText('Estado'), { target: { value: 'ACTIVE' } })
    fireEvent.click(within(panel).getByLabelText('Sin asignar'))
    await waitFor(() => expect(direccion(router)).toBe('?estado=ACTIVE&libre=si'))
    fireEvent.click(within(panel).getByRole('button', { name: 'Ver 2 entregas' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(boton('Filtros (2)')).toBeInTheDocument()
  })
})
