import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { FeriadosPage } from './FeriadosPage'

const EXISTENTE = { id: 'a', date: '2027-01-01', name: 'Año Nuevo viejo', kind: 'FERIADO' }
const RESULTADO = { created: 1, updated: 0, skipped: 1 }
const DOS = 'fecha;nombre;clase\n01/01/2027;Año Nuevo;Feriado\n08/02/2027;Carnaval;'

function servidor({
  escritura = () => respuestaJson(RESULTADO),
  consulta = (anio: string) => respuestaJson(anio === '2027' ? [EXISTENTE] : []),
} = {}) {
  fetchMock.mockImplementation((url, init) => {
    if (init?.method === 'POST') return Promise.resolve(escritura())
    const anio = new URL(String(url), 'http://x').searchParams.get('year') ?? ''
    return Promise.resolve(consulta(anio))
  })
}

function abrir() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Feriados', grupo: 'Operación', permiso: 'GESTIONAR_ALERTAS' }}
          >
            <FeriadosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Carga masiva' }))
}

const dialogo = () => within(screen.getByRole('dialog'))
const boton = (name: string) => dialogo().getByRole('button', { name })
const cuadro = () => dialogo().getByLabelText(/pega las filas/)
const pegar = (texto: string) => fireEvent.change(cuadro(), { target: { value: texto } })
const elegir = (archivo: File) =>
  fireEvent.change(dialogo().getByLabelText('Archivo CSV'), { target: { files: [archivo] } })
const filaDe = (nombre: string) => dialogo().getByText(nombre).closest('tr')!
const envios = () =>
  fetchMock.mock.calls
    .filter(([, i]) => i?.method === 'POST')
    .map(([url, i]) => ({ url: String(url), cuerpo: JSON.parse(String(i!.body)) }))

async function revisar(texto: string) {
  pegar(texto)
  fireEvent.click(boton('Revisar'))
  await waitFor(() => expect(dialogo().queryByText(/Comprobando/)).not.toBeInTheDocument())
}

describe('Carga masiva de feriados', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T17:00:00Z') })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    vi.useRealTimers()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('sin texto no se puede revisar', () => {
    servidor()
    abrir()

    expect(boton('Revisar')).toBeDisabled()
    expect(screen.getByRole('dialog')).toHaveClass('modal--ancha')
  })

  it('lee un archivo windows-1252 sin dañar tildes ni eñes', async () => {
    servidor()
    abrir()
    // «01/01/2027;Año Nuevo» en windows-1252.
    const bytes = Uint8Array.from('01/01/2027;Año Nuevo', (c) => c.charCodeAt(0))
    elegir(new File([bytes], 'feriados.csv', { type: 'text/csv' }))

    expect(await dialogo().findByText(/«feriados.csv» leído/)).toBeInTheDocument()
    expect(cuadro()).toHaveValue('01/01/2027;Año Nuevo')
    expect(dialogo().getByLabelText('Archivo CSV')).toHaveValue('')
  })

  it('acepta un archivo arrastrado y no deja que el navegador lo abra', async () => {
    servidor()
    abrir()
    const zona = cuadro().closest('.carga')!
    const dataTransfer = {
      types: ['Files'],
      files: [new File(['2027-01-01;A'], 'soltado.csv')],
    }

    expect(fireEvent.dragOver(zona, { dataTransfer })).toBe(false)
    expect(zona).toHaveClass('carga--encima')
    expect(fireEvent.drop(zona, { dataTransfer })).toBe(false)

    expect(await dialogo().findByText(/«soltado.csv» leído/)).toBeInTheDocument()
    expect(zona).not.toHaveClass('carga--encima')
  })

  it('arrastrar texto no se intercepta', () => {
    servidor()
    abrir()

    const dataTransfer = { types: ['text/plain'], files: [] }
    expect(fireEvent.drop(cuadro(), { dataTransfer })).toBe(true)
  })

  it.each([
    ['feriados.xlsx', 10],
    ['grande.xlsx', 300_000],
  ])('con %s explica cómo pasarlo a CSV', async (nombre, tamano) => {
    servidor()
    abrir()
    elegir(new File(['x'.repeat(tamano)], nombre))

    expect(await dialogo().findByRole('alert')).toHaveTextContent('CSV UTF-8')
    expect(cuadro()).toHaveValue('')
  })

  it('rechaza un archivo de más de 200 kB', async () => {
    servidor()
    abrir()
    elegir(new File(['x'.repeat(200_001)], 'grande.csv'))

    expect(await dialogo().findByRole('alert')).toHaveTextContent('supera los 200 kB')
  })

  it('el problema de todo el envío se muestra sin salir del primer paso', () => {
    servidor()
    abrir()
    pegar('fecha;nombre')
    fireEvent.click(boton('Revisar'))

    expect(dialogo().getByRole('alert')).toHaveTextContent('No hay filas con datos')
    expect(cuadro()).toHaveAttribute('aria-invalid', 'true')
  })

  it('la vista previa distingue nuevas y existentes, avisa del año y conserva el texto', async () => {
    servidor()
    abrir()
    await revisar(DOS)

    expect(dialogo().getByText('1 nuevo, 1 ya existe')).toHaveFocus()
    const existente = filaDe('Año Nuevo')
    expect(within(existente).getByText('1 de enero de 2027')).toBeInTheDocument()
    expect(within(existente).getByText('viernes')).toBeInTheDocument()
    expect(within(existente).getByText('Ahora: «Año Nuevo viejo» (Feriado)')).toBeInTheDocument()
    expect(within(filaDe('Carnaval')).getByText('Nuevo')).toBeInTheDocument()
    expect(dialogo().getByText(/no del año seleccionado \(2026\)/)).toBeInTheDocument()
    expect(dialogo().getByLabelText('Conservar las actuales')).toBeChecked()

    fireEvent.click(boton('Volver'))
    expect(cuadro()).toHaveValue(DOS)
    expect(cuadro()).toHaveFocus()
  })

  it.each([
    ['Conservar las actuales', 'SKIP'],
    ['Actualizar nombre y clase', 'UPDATE'],
  ])('con «%s» envía %s, avisa, refresca y cambia de año', async (opcion, onExisting) => {
    const invalidar = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    servidor()
    abrir()
    await revisar(DOS)
    fireEvent.click(dialogo().getByLabelText(opcion))
    fireEvent.click(boton('Guardar'))

    expect(
      await screen.findByText('Carga completa: 1 nuevo, 0 actualizados, 1 omitido'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Año')).toHaveValue('2027'))
    expect(envios()).toHaveLength(1)
    expect(envios()[0]!.url).toMatch(/\/holidays\/bulk$/)
    expect(envios()[0]!.cuerpo).toEqual({
      onExisting,
      holidays: [
        { date: '2027-01-01', name: 'Año Nuevo', kind: 'FERIADO' },
        { date: '2027-02-08', name: 'Carnaval', kind: 'FERIADO' },
      ],
    })
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['configuracion', 'feriados'] })
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['pico-y-placa', 'aviso'] })
    invalidar.mockRestore()
  })

  it('con errores no deja guardar hasta quitar esas filas', async () => {
    servidor()
    abrir()
    await revisar('08/02/2027;Carnaval\n01/13/2027;Mala\n8-2-2027;Repetida\n;<b>x</b>')

    expect(dialogo().getByText('1 nuevo, 3 con error')).toBeInTheDocument()
    expect(within(filaDe('Mala')).getByText(/El mes 13 no existe/)).toBeInTheDocument()
    expect(within(filaDe('Repetida')).getByText('Repite la fecha de la fila 1')).toBeInTheDocument()
    expect(dialogo().getByText('<b>x</b>')).toBeInTheDocument()
    expect(boton('Guardar')).toBeDisabled()

    fireEvent.click(boton('Quitar filas con error'))

    expect(dialogo().getByText('1 nuevo')).toHaveFocus()
    expect(dialogo().queryByText('Mala')).not.toBeInTheDocument()
    expect(boton('Guardar')).toBeEnabled()
  })

  it('el 422 se muestra en la fila enviada y se puede quitar', async () => {
    servidor({
      escritura: () =>
        respuestaJson(
          { status: 422, errors: [{ field: 'holidays[1].date', message: 'Fecha no admitida' }] },
          422,
        ),
    })
    abrir()
    // La fila 2 no se envía: el índice 1 es la fila 3.
    await revisar('08/02/2027;Carnaval\n;Sin fecha\n26/03/2027;Viernes Santo')
    fireEvent.click(boton('Quitar filas con error'))
    fireEvent.click(boton('Guardar'))

    expect(await dialogo().findByText('Fecha no admitida')).toBeInTheDocument()
    const fila = filaDe('Viernes Santo')
    expect(within(fila).getByText('3')).toBeInTheDocument()
    expect(within(fila).getByText('Error')).toBeInTheDocument()
    expect(boton('Guardar')).toBeDisabled()

    fireEvent.click(boton('Quitar filas con error'))
    expect(boton('Guardar')).toBeEnabled()
  })

  it('un 422 que no apunta a una fila sale como error general', async () => {
    servidor({
      escritura: () =>
        respuestaJson(
          { status: 422, errors: [{ field: 'holidays', message: 'Demasiadas filas' }] },
          422,
        ),
    })
    abrir()
    await revisar(DOS)
    fireEvent.click(boton('Guardar'))

    expect(await dialogo().findByRole('alert')).toHaveTextContent('Demasiadas filas')
  })

  it('el 409 dice que no se guardó nada y deja reintentar', async () => {
    servidor({ escritura: () => respuestaJson({ status: 409 }, 409) })
    abrir()
    await revisar(DOS)
    fireEvent.click(boton('Guardar'))

    expect(await dialogo().findByRole('alert')).toHaveTextContent('no se guardó nada')
    await waitFor(() => expect(boton('Guardar')).toBeEnabled())
  })

  it('si no puede consultar lo existente lo dice y permite guardar', async () => {
    servidor({ consulta: () => respuestaJson({ status: 500 }, 500) })
    abrir()
    await revisar(DOS)

    expect(dialogo().getByText('2 sin comprobar')).toBeInTheDocument()
    expect(
      dialogo().getByText(/No se pudo comprobar cuáles ya existen en 2027/),
    ).toBeInTheDocument()
    expect(dialogo().getByLabelText('Conservar las actuales')).toBeChecked()
    fireEvent.click(boton('Guardar'))

    await waitFor(() => expect(envios()).toHaveLength(1))
  })

  it('avisa de fechas de varios años y muestra el que más filas tiene', async () => {
    servidor()
    abrir()
    await revisar('25/12/2027;A\n01/01/2028;B\n02/01/2028;C')

    expect(dialogo().getByText('Hay fechas de 2 años: 2027 y 2028.')).toBeInTheDocument()
    fireEvent.click(boton('Guardar'))

    await waitFor(() => expect(screen.getByLabelText('Año')).toHaveValue('2028'))
  })

  it('ofrece la plantilla del año elegido con BOM y punto y coma', () => {
    servidor()
    abrir()

    const enlace = dialogo().getByRole('link', { name: 'Descargar plantilla' })
    expect(enlace).toHaveAttribute('download', 'plantilla-feriados.csv')
    const contenido = decodeURIComponent(enlace.getAttribute('href')!.split(',').slice(1).join(','))
    expect(contenido.startsWith('\uFEFFfecha;nombre;clase\r\n01/01/2026;')).toBe(true)
  })
  describe('con más filas que las que caben en una página', () => {
    // 14 filas; solo la 12 y la 14 (líneas del texto) no tienen clase válida.
    const MUCHAS = [
      'fecha;nombre;clase',
      ...Array.from({ length: 14 }, (_, i) => {
        const dia = String(i + 1).padStart(2, '0')
        return `${dia}/03/2027;Día ${i + 1};${i === 10 || i === 12 ? 'Otra' : 'Feriado'}`
      }),
    ].join('\n')
    const nombres = () =>
      within(dialogo().getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map((f) => f.querySelectorAll('td')[3]!.textContent)

    afterEach(() => localStorage.clear())

    it('el resumen cuenta todas y las filas con error salen primero', async () => {
      servidor()
      abrir()
      await revisar(MUCHAS)

      expect(dialogo().getByText('12 nuevos, 2 con error')).toBeInTheDocument()
      expect(dialogo().getByText('1–10 de 14')).toBeInTheDocument()
      expect(nombres().slice(0, 3)).toEqual(['Día 11', 'Día 13', 'Día 1'])
    })

    it('quitar las filas con error actúa sobre todas y se envían en su orden', async () => {
      servidor()
      abrir()
      await revisar(MUCHAS)
      fireEvent.click(boton('Última página'))

      fireEvent.click(boton('Quitar filas con error'))

      expect(dialogo().getByText('1–10 de 12')).toBeInTheDocument()
      fireEvent.click(boton('Guardar'))
      await waitFor(() => expect(envios()).toHaveLength(1))
      const enviados = envios()[0]!.cuerpo.holidays.map((h: { name: string }) => h.name)
      expect(enviados).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14].map((n) => `Día ${n}`))
    })
  })
})
