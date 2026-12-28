import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { ReglasAlertaPage } from './ReglasAlertaPage'
import { confirmar, elegirAccion, fila, PICO_INICIAL } from './testing'

const base = {
  enabled: true,
  severity: 'MEDIUM',
  updatedAt: null,
  updatedBy: null,
  lecturasDeExceso: null,
  paradaMinimaS: null,
  limiteGlobalKmh: null,
  sinSenalS: null,
}
const GENERAL = {
  ...base,
  id: 'g1',
  type: 'GEOFENCE_EXIT',
  name: null,
  deFabrica: true,
  vehicleTypes: [],
}
const PROPIA = {
  ...base,
  id: 'p1',
  type: 'SPEEDING',
  name: 'Motos despacio',
  deFabrica: false,
  vehicleTypes: ['MOTO'],
  lecturasDeExceso: 2,
  limiteGlobalKmh: 60,
}
const TIPOS = [
  { code: 'MOTO', name: 'Moto', active: true },
  { code: 'CAMION', name: 'Camión', active: true },
  { code: 'TRICICLO', name: 'Triciclo', active: false },
]

function servidor(reglas: unknown[], escritura?: () => Response) {
  fetchMock.mockImplementation((url, init) => {
    if (String(url).includes('/vehicle-types'))
      return Promise.resolve(
        respuestaJson({ items: TIPOS, page: 0, size: 200, total: TIPOS.length }),
      )
    if (String(url).includes('/pico-y-placa')) return Promise.resolve(respuestaJson(PICO_INICIAL))
    if (init?.method && escritura) return Promise.resolve(escritura())
    return Promise.resolve(respuestaJson(reglas))
  })
}

function pantalla(permisos = ['GESTIONAR_ALERTAS', 'GESTIONAR_FLOTA'], ruta = '/') {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[ruta]}>
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Reglas de alerta',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ALERTAS',
            }}
          >
            <ReglasAlertaPage />
          </SeccionContext>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const llamadas = (metodo: string) => fetchMock.mock.calls.filter(([, i]) => i?.method === metodo)
const cuerpoDe = (metodo: string) => JSON.parse(String(llamadas(metodo)[0]![1]!.body))
const escribir = (etiqueta: RegExp, valor: string) =>
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(etiqueta), {
    target: { value: valor },
  })

async function abrirNueva() {
  fireEvent.click(await screen.findByRole('button', { name: 'Nueva regla' }))
  return screen.getByRole('dialog')
}

describe('Reglas por tipo de vehículo', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    useSessionStore.getState().clear()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('distingue las de fábrica de las propias y las describe', async () => {
    servidor([GENERAL, PROPIA])
    pantalla()

    const regla = await fila('Motos despacio')
    expect(within(regla).getByText('Exceso de velocidad')).toBeInTheDocument()
    expect(within(regla).getByText('Más de 60 km/h en 2 lecturas seguidas')).toBeInTheDocument()
    expect(await within(regla).findByText('Moto')).toBeInTheDocument()
    expect(within(regla).getByText('Media')).toBeInTheDocument()
    expect(within(regla).getByText('Activa')).toBeInTheDocument()
    expect(within(await fila('Salida de zona')).getByText('De fábrica')).toBeInTheDocument()
  })

  it('la de fábrica dice qué tipos cubre una propia activa', async () => {
    const fabrica = { ...PROPIA, id: 'g2', name: null, deFabrica: true, vehicleTypes: [] }
    servidor([fabrica, PROPIA])
    pantalla()

    expect(
      await within(await fila('Exceso de velocidad')).findByText('Toda la flota, salvo Moto'),
    ).toBeInTheDocument()
  })

  it('sin reglas propias explica para qué sirven', async () => {
    servidor([GENERAL])
    pantalla()

    expect(await screen.findByText(/No hay reglas propias/)).toBeInTheDocument()
  })

  it('crea una regla sin arrastrar parámetros de la condición anterior', async () => {
    servidor([GENERAL], () => respuestaJson(PROPIA, 201))
    pantalla()
    const dialogo = await abrirNueva()

    escribir(/Límite de velocidad/, '60')
    escribir(/Condición/, 'LONG_STOP')
    expect(within(dialogo).queryByLabelText(/Límite de velocidad/)).not.toBeInTheDocument()
    escribir(/Parada mínima/, '300')
    escribir(/Nombre/, ' Motos paradas ')
    escribir(/Gravedad/, 'HIGH')
    expect(within(dialogo).getByRole('button', { name: 'Crear regla' })).toBeDisabled()
    fireEvent.click(await within(dialogo).findByRole('checkbox', { name: 'Moto' }))
    expect(within(dialogo).queryByRole('checkbox', { name: /Triciclo/ })).not.toBeInTheDocument()
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear regla' }))

    expect(await screen.findByText('Regla «Motos paradas» creada')).toBeInTheDocument()
    expect(String(llamadas('POST')[0]![0])).toMatch(/\/alert-rules\/custom$/)
    expect(cuerpoDe('POST')).toEqual({
      type: 'LONG_STOP',
      name: 'Motos paradas',
      enabled: true,
      severity: 'HIGH',
      paradaMinimaS: 300,
      vehicleTypes: ['MOTO'],
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('cada condición muestra sus parámetros y valida nombre y tipos', async () => {
    servidor([GENERAL])
    pantalla()
    const dialogo = await abrirNueva()

    expect(within(dialogo).getByLabelText(/Lecturas de exceso/)).toBeInTheDocument()
    escribir(/Condición/, 'NO_SIGNAL')
    expect(within(dialogo).getByLabelText(/Tiempo sin señal/)).toBeInTheDocument()
    expect(within(dialogo).queryByLabelText(/Lecturas de exceso/)).not.toBeInTheDocument()

    escribir(/Nombre/, '---')
    fireEvent.blur(within(dialogo).getByLabelText(/Nombre/))
    expect(within(dialogo).getByText(/alguna letra o número/)).toBeInTheDocument()
    const moto = await within(dialogo).findByRole('checkbox', { name: 'Moto' })
    fireEvent.click(moto)
    fireEvent.click(moto)
    expect(within(dialogo).getByText('Elige al menos un tipo de vehículo')).toBeInTheDocument()
  })

  it('edita con PUT y la condición fija', async () => {
    servidor([PROPIA], () => respuestaJson(PROPIA))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Motos despacio' }))
    const dialogo = screen.getByRole('dialog')

    expect(within(dialogo).getByLabelText(/Condición/)).toBeDisabled()
    escribir(/Límite de velocidad/, '50')
    fireEvent.click(await within(dialogo).findByRole('checkbox', { name: 'Camión' }))
    fireEvent.click(within(dialogo).getByRole('checkbox', { name: 'Regla activa' }))
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Regla «Motos despacio» actualizada')).toBeInTheDocument()
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/alert-rules\/custom\/p1$/)
    expect(cuerpoDe('PUT')).toEqual({
      type: 'SPEEDING',
      name: 'Motos despacio',
      enabled: false,
      severity: 'MEDIUM',
      lecturasDeExceso: 2,
      limiteGlobalKmh: 50,
      vehicleTypes: ['MOTO', 'CAMION'],
    })
  })

  it('el 409 muestra el detalle del servidor en el formulario', async () => {
    const detail = 'Ya existe una regla propia de SPEEDING para: MOTO'
    servidor([PROPIA], () => respuestaJson({ status: 409, detail }, 409))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Motos despacio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await within(screen.getByRole('dialog')).findByText(detail)).toBeInTheDocument()
  })

  it('el 422 se muestra en su campo', async () => {
    servidor([PROPIA], () =>
      respuestaJson(
        { status: 422, field: 'vehicleTypes', detail: 'No existe el tipo de vehículo MOTO' },
        422,
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Motos despacio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('No existe el tipo de vehículo MOTO')).toBeInTheDocument()
  })

  it('elimina solo tras confirmar y explica que vuelve la de fábrica', async () => {
    servidor([PROPIA], () => new Response(null, { status: 204 }))
    pantalla()
    await elegirAccion('Motos despacio', 'Eliminar')

    expect(screen.getByRole('alertdialog')).toHaveTextContent('vuelve a regir la regla de fábrica')
    expect(llamadas('DELETE')).toHaveLength(0)
    confirmar('Eliminar')

    expect(await screen.findByText('Regla «Motos despacio» eliminada')).toBeInTheDocument()
    expect(String(llamadas('DELETE')[0]![0])).toMatch(/\/alert-rules\/custom\/p1$/)
  })

  it('un fallo al eliminar se avisa', async () => {
    servidor([PROPIA], () => respuestaJson({ status: 404, detail: 'No es una regla propia' }, 404))
    pantalla()
    await elegirAccion('Motos despacio', 'Eliminar')
    confirmar('Eliminar')

    expect(await screen.findByText('No es una regla propia')).toBeInTheDocument()
  })

  it('desactiva desde la fila reenviando la regla entera', async () => {
    servidor([PROPIA], () => respuestaJson(PROPIA))
    pantalla()
    await elegirAccion('Motos despacio', 'Desactivar')

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'dejará de vigilar: Más de 60 km/h en 2 lecturas seguidas',
    )
    confirmar('Desactivar')

    expect(await screen.findByText('Regla «Motos despacio» desactivada')).toBeInTheDocument()
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/alert-rules\/custom\/p1$/)
    expect(cuerpoDe('PUT')).toEqual({
      type: 'SPEEDING',
      name: 'Motos despacio',
      enabled: false,
      severity: 'MEDIUM',
      lecturasDeExceso: 2,
      limiteGlobalKmh: 60,
      vehicleTypes: ['MOTO'],
    })
  })

  const nueva = () => screen.getByRole('button', { name: 'Nueva regla' })

  it('al eliminar una regla el foco pasa a «Nueva regla»', async () => {
    const reglas: unknown[] = [PROPIA]
    servidor(reglas, () => {
      reglas.length = 0
      return new Response(null, { status: 204 })
    })
    pantalla()
    await elegirAccion('Motos despacio', 'Eliminar')
    confirmar('Eliminar')

    await waitFor(() => expect(nueva()).toHaveFocus())
  })

  it('al desactivar con el filtro «Activas» el foco pasa a «Nueva regla»', async () => {
    const reglas: unknown[] = [PROPIA]
    servidor(reglas, () => {
      reglas[0] = { ...PROPIA, enabled: false }
      return respuestaJson(reglas[0])
    })
    pantalla(undefined, '/?estado=activa')
    await elegirAccion('Motos despacio', 'Desactivar')
    confirmar('Desactivar')

    await waitFor(() => expect(nueva()).toHaveFocus())
  })

  it('al desactivar sin ese filtro el foco sigue en la fila', async () => {
    servidor([PROPIA], () => respuestaJson(PROPIA))
    pantalla()
    await elegirAccion('Motos despacio', 'Desactivar')
    confirmar('Desactivar')

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Más acciones de Motos despacio' })).toHaveFocus()
  })

  it('el 409 al activar desde la fila se avisa', async () => {
    const detail = 'Ya existe una regla propia de SPEEDING para: MOTO'
    servidor([{ ...PROPIA, enabled: false }], () => respuestaJson({ status: 409, detail }, 409))
    pantalla()
    await elegirAccion('Motos despacio', 'Activar')

    expect(await screen.findByText(detail)).toBeInTheDocument()
  })

  it('con solo el permiso de alertas consulta los tipos y muestra sus nombres', async () => {
    servidor([PROPIA])
    pantalla(['GESTIONAR_ALERTAS'])
    const regla = await fila('Motos despacio')

    expect(await within(regla).findByText('Moto')).toBeInTheDocument()
    const dialogo = await abrirNueva()
    expect(within(dialogo).getByRole('checkbox', { name: 'Camión' })).toBeInTheDocument()
    expect(within(dialogo).queryByRole('status')).not.toBeInTheDocument()
  })

  it('sin permiso para leer tipos no los consulta, muestra códigos y avisa', async () => {
    servidor([PROPIA])
    pantalla([])
    const regla = await fila('Motos despacio')

    expect(within(regla).getByText('MOTO')).toBeInTheDocument()
    const dialogo = await abrirNueva()
    expect(within(dialogo).getByRole('status')).toHaveTextContent('No tienes permiso')
    expect(within(dialogo).queryByRole('checkbox', { name: 'MOTO' })).not.toBeInTheDocument()
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Editar Motos despacio' }))
    expect(within(screen.getByRole('dialog')).getByRole('checkbox', { name: 'MOTO' })).toBeChecked()
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/vehicle-types'))).toBe(false)
  })

  it('si falla la consulta de tipos la página sigue en pie', async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/vehicle-types')
          ? respuestaJson({ status: 500, detail: 'x' }, 500)
          : respuestaJson(String(url).includes('/pico-y-placa') ? PICO_INICIAL : [PROPIA]),
      ),
    )
    pantalla()
    await fila('Motos despacio')
    const dialogo = await abrirNueva()

    await waitFor(() =>
      expect(within(dialogo).getByRole('status')).toHaveTextContent('No se pudieron cargar'),
    )
  })
})
