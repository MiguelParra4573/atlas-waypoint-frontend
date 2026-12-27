import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { enlaceNuevaReglaDeZona, RUTA_REGLAS } from './reglaPedida'
import { ReglasAlertaPage } from './ReglasAlertaPage'
import { elegirAccion, fila, PICO_INICIAL } from './testing'

const base = {
  enabled: true,
  severity: 'MEDIUM',
  updatedAt: null,
  updatedBy: null,
  lecturasDeExceso: null,
  paradaMinimaS: null,
  limiteGlobalKmh: null,
  sinSenalS: null,
  deFabrica: false,
  vehicleTypes: ['MOTO'],
  geofenceId: null,
  horario: null,
}
const ZONA = {
  ...base,
  id: 'z1',
  type: 'ZONE_ENTRY',
  name: 'Vigilar puerto',
  geofenceId: 'puerto',
  horario: { days: ['MONDAY', 'TUESDAY', 'WEDNESDAY'], start: '08:00', end: '18:00' },
}
const NOCHES = {
  ...base,
  id: 'f1',
  type: 'OFF_HOURS',
  name: 'Noches',
  horario: { days: ['MONDAY', 'FRIDAY'], start: '22:00', end: '05:00' },
}
const geocerca = (id: string, name: string, active = true) => ({ id, name, active })
const ZONAS = [geocerca('puerto', 'Puerto'), geocerca('vieja', 'Bodega vieja', false)]
const TIPOS = [{ code: 'MOTO', name: 'Moto', active: true }]
const pagina = (items: unknown[]) => ({ items, page: 0, size: 200, total: items.length })

function servidor(reglas: unknown[], zonas: unknown[] = ZONAS, escritura?: () => Response) {
  fetchMock.mockImplementation((url, init) => {
    const u = String(url)
    if (u.includes('/vehicle-types')) return Promise.resolve(respuestaJson(pagina(TIPOS)))
    if (u.includes('/geofences')) return Promise.resolve(respuestaJson(pagina(zonas)))
    if (u.includes('/pico-y-placa')) return Promise.resolve(respuestaJson(PICO_INICIAL))
    if (init?.method) return Promise.resolve(escritura ? escritura() : respuestaJson(NOCHES, 201))
    return Promise.resolve(respuestaJson(reglas))
  })
}

function Direccion() {
  return <p data-testid="direccion">{useLocation().search}</p>
}

function pantalla(permisos = ['GESTIONAR_ALERTAS', 'VER_OPERACION'], ruta = '/') {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[ruta]}>
        <Direccion />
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
const ventana = () => within(screen.getByRole('dialog'))
const escribir = (etiqueta: RegExp | string, valor: string) =>
  fireEvent.change(ventana().getByLabelText(etiqueta), { target: { value: valor } })
const marcar = (nombre: string) =>
  fireEvent.click(ventana().getByRole('checkbox', { name: nombre }))
const pulsar = (nombre: string) => fireEvent.click(ventana().getByRole('button', { name: nombre }))
const boton = (nombre: string) => ventana().getByRole('button', { name: nombre })

const campoZona = () => ventana().getByRole('combobox', { name: /Zona/ })
const zonasCargadas = () =>
  waitFor(() => expect(campoZona()).not.toHaveAttribute('placeholder', 'Cargando…'))
function elegirZona(nombre: RegExp) {
  fireEvent.click(campoZona())
  fireEvent.click(screen.getByRole('option', { name: nombre }))
}

async function abrirNueva(condicion: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Nueva regla' }))
  escribir(/Nombre/, 'Mi regla')
  escribir(/Condición/, condicion)
  fireEvent.click(await ventana().findByRole('checkbox', { name: 'Moto' }))
}

async function abrirEdicion(nombre: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Editar ${nombre}` }))
}

describe('Condiciones de zona y fuera de horario', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    useSessionStore.getState().clear()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('desde una geocerca abre «Nueva regla» con la zona puesta, una sola vez', async () => {
    servidor([])
    pantalla(undefined, enlaceNuevaReglaDeZona('puerto', 'Puerto').replace(RUTA_REGLAS, '/'))

    expect(await screen.findByRole('dialog', { name: 'Nueva regla' })).toBeInTheDocument()
    expect(ventana().getByLabelText(/Nombre/)).toHaveValue('Entrada a Puerto')
    expect(ventana().getByLabelText(/Condición/)).toHaveValue('ZONE_ENTRY')
    await waitFor(() => expect(campoZona()).toHaveValue('Puerto'))
    expect(screen.getByTestId('direccion')).toHaveTextContent(/^$/)

    pulsar('Cancelar')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva regla' }))
    expect(ventana().getByLabelText(/Nombre/)).toHaveValue('')
    expect(ventana().getByLabelText(/Condición/)).toHaveValue('SPEEDING')
  })

  it('crea una entrada a zona sin horario, solo con zonas activas', async () => {
    servidor([])
    pantalla()
    await abrirNueva('ZONE_ENTRY')

    expect(ventana().getByText(/no reemplaza a ninguna/)).toBeInTheDocument()
    expect(ventana().queryByLabelText('Hora de inicio')).not.toBeInTheDocument()
    expect(boton('Crear regla')).toBeDisabled()
    await zonasCargadas()
    fireEvent.click(campoZona())
    expect(screen.queryByRole('option', { name: /Bodega vieja/ })).not.toBeInTheDocument()
    elegirZona(/^Puerto/)
    pulsar('Crear regla')

    expect(await screen.findByText('Regla «Mi regla» creada')).toBeInTheDocument()
    expect(cuerpoDe('POST')).toEqual({
      type: 'ZONE_ENTRY',
      name: 'Mi regla',
      enabled: true,
      severity: 'MEDIUM',
      vehicleTypes: ['MOTO'],
      geofenceId: 'puerto',
    })
  })

  it('crea fuera de horario cruzando la medianoche, sin zona ni parámetros ajenos', async () => {
    servidor([])
    pantalla()
    await abrirNueva('OFF_HOURS')

    expect(ventana().getByText(/dentro de los días y horas que elijas/)).toBeInTheDocument()
    expect(ventana().queryByLabelText(/Zona/)).not.toBeInTheDocument()
    expect(boton('Crear regla')).toBeDisabled()
    pulsar('Todos')
    expect(ventana().getByRole('checkbox', { name: 'Domingo' })).toBeChecked()
    pulsar('Lunes a viernes')
    expect(ventana().getByRole('checkbox', { name: 'Domingo' })).not.toBeChecked()
    escribir('Hora de inicio', '22:00')
    escribir('Hora de fin', '05:00')
    expect(ventana().getByText('Termina al día siguiente')).toBeInTheDocument()
    pulsar('Crear regla')

    expect(await screen.findByText('Regla «Mi regla» creada')).toBeInTheDocument()
    expect(cuerpoDe('POST')).toEqual({
      type: 'OFF_HOURS',
      name: 'Mi regla',
      enabled: true,
      severity: 'MEDIUM',
      vehicleTypes: ['MOTO'],
      horario: {
        days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
        start: '22:00',
        end: '05:00',
      },
    })
  })

  it('avisa de días sin marcar, horas vacías y horas iguales', async () => {
    servidor([])
    pantalla()
    await abrirNueva('OFF_HOURS')

    marcar('Sábado')
    marcar('Sábado')
    expect(ventana().getByText('Elige al menos un día')).toBeInTheDocument()
    fireEvent.blur(ventana().getByLabelText('Hora de inicio'))
    expect(ventana().getByText('Indica la hora de inicio')).toBeInTheDocument()
    escribir('Hora de inicio', '08:00')
    escribir('Hora de fin', '08:00')
    fireEvent.blur(ventana().getByLabelText('Hora de fin'))
    expect(
      ventana().getByText('La hora de fin debe ser distinta de la de inicio'),
    ).toBeInTheDocument()
    expect(ventana().queryByText('Termina al día siguiente')).not.toBeInTheDocument()
    expect(boton('Crear regla')).toBeDisabled()
  })

  it('al editar, quitar «Solo en un horario» deja de enviarlo y la condición no cambia', async () => {
    servidor([ZONA], ZONAS, () => respuestaJson(ZONA))
    pantalla()
    await abrirEdicion('Vigilar puerto')

    expect(ventana().getByLabelText(/Condición/)).toBeDisabled()
    expect(ventana().getByLabelText('Hora de inicio')).toHaveValue('08:00')
    await zonasCargadas()
    marcar('Solo en un horario')
    pulsar('Guardar cambios')

    expect(await screen.findByText('Regla «Vigilar puerto» actualizada')).toBeInTheDocument()
    expect(cuerpoDe('PUT')).toEqual({
      type: 'ZONE_ENTRY',
      name: 'Vigilar puerto',
      enabled: true,
      severity: 'MEDIUM',
      vehicleTypes: ['MOTO'],
      geofenceId: 'puerto',
    })
  })

  it('edita fuera de horario con su horario', async () => {
    servidor([NOCHES], ZONAS, () => respuestaJson(NOCHES))
    pantalla()
    await abrirEdicion('Noches')

    marcar('Viernes')
    pulsar('Guardar cambios')

    expect(await screen.findByText('Regla «Noches» actualizada')).toBeInTheDocument()
    expect(cuerpoDe('PUT')).toEqual({
      type: 'OFF_HOURS',
      name: 'Noches',
      enabled: true,
      severity: 'MEDIUM',
      vehicleTypes: ['MOTO'],
      horario: { days: ['MONDAY'], start: '22:00', end: '05:00' },
    })
  })

  it('con la zona desactivada avisa que no vigila y exige otra zona si queda encendida', async () => {
    servidor([{ ...ZONA, geofenceId: 'vieja' }])
    pantalla()
    const renglon = await fila('Vigilar puerto')
    expect(await within(renglon).findByText(/no vigila mientras siga así/)).toBeInTheDocument()

    await abrirEdicion('Vigilar puerto')
    expect(await ventana().findByText(/no vigila mientras siga así/)).toBeInTheDocument()
    expect(boton('Guardar cambios')).toBeDisabled()
    elegirZona(/^Puerto/)
    expect(ventana().queryByText(/no vigila/)).not.toBeInTheDocument()
    expect(boton('Guardar cambios')).toBeEnabled()
  })

  it('con la zona desactivada permite apagar la regla sin cambiar de zona', async () => {
    const regla = { ...ZONA, geofenceId: 'vieja' }
    servidor([regla], ZONAS, () => respuestaJson(regla))
    pantalla()
    await abrirEdicion('Vigilar puerto')
    await ventana().findByText(/desactiva la regla/)

    marcar('Regla activa')
    pulsar('Guardar cambios')

    expect(await screen.findByText('Regla «Vigilar puerto» actualizada')).toBeInTheDocument()
    expect(cuerpoDe('PUT')).toMatchObject({ enabled: false, geofenceId: 'vieja' })
  })

  it('una regla nueva apagada tampoco puede quedarse sin zona', async () => {
    servidor([])
    pantalla()
    await abrirNueva('ZONE_ENTRY')
    marcar('Regla activa')

    expect(boton('Crear regla')).toBeDisabled()
  })

  it('sin zonas activas enlaza a Geocercas', async () => {
    servidor([], [])
    pantalla()
    await abrirNueva('ZONE_ENTRY')

    expect(
      await ventana().findByRole('link', { name: 'Crea o reactiva una en Geocercas' }),
    ).toHaveAttribute('href', '/configuracion/geocercas')
    expect(boton('Crear regla')).toBeDisabled()
  })

  it('sin permiso para ver las zonas lo dice y no deja crear', async () => {
    servidor([])
    pantalla(['GESTIONAR_ALERTAS'])
    await abrirNueva('ZONE_ENTRY')

    expect(ventana().getByText(/ahora no puedes elegir una/)).toBeInTheDocument()
    expect(boton('Crear regla')).toBeDisabled()
  })

  it.each([
    ['geofenceId', 'La geocerca no existe o está desactivada'],
    ['horario.days', 'Elija al menos un día'],
    ['horario.start', 'La hora va como HH:mm'],
    ['horario.end', 'La hora de fin debe ser distinta de la de inicio'],
    ['horario', 'El horario no sirve'],
  ])('el 422 de %s se muestra junto a su campo', async (field, detail) => {
    servidor([ZONA], ZONAS, () => respuestaJson({ status: 422, field, detail }, 422))
    pantalla()
    await abrirEdicion('Vigilar puerto')
    await zonasCargadas()
    pulsar('Guardar cambios')

    const aviso = await ventana().findByText(detail)
    expect(aviso).toHaveClass('a-field__error')
    expect(aviso).not.toHaveClass('modal__error')
  })

  it('resume cada regla en su fila y explica que al eliminar deja de avisar', async () => {
    const todos = {
      ...NOCHES,
      id: 'f2',
      name: 'Siempre',
      horario: {
        days: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
        start: '13:00',
        end: '14:00',
      },
    }
    const sueltos = { ...ZONA, id: 'z2', name: 'Puerto siempre', horario: null }
    servidor([ZONA, NOCHES, todos, sueltos])
    pantalla()

    const zona = await fila('Vigilar puerto')
    expect(
      await within(zona).findByText('Entrada a Puerto · lunes a miércoles, 08:00 a 18:00'),
    ).toBeInTheDocument()
    expect(within(zona).getByText('Entrada a una zona')).toBeInTheDocument()
    expect(
      screen.getByText('Se mueve entre 22:00 y 05:00 (día siguiente) · lunes y viernes'),
    ).toBeInTheDocument()
    expect(screen.getByText('Se mueve entre 13:00 y 14:00 · todos los días')).toBeInTheDocument()
    expect(screen.getByText('Entrada a Puerto · a cualquier hora')).toBeInTheDocument()

    await elegirAccion('Noches', 'Eliminar')
    const confirmacion = screen.getByRole('alertdialog')
    expect(confirmacion).toHaveTextContent('dejará de avisar')
    expect(confirmacion).not.toHaveTextContent('regla de fábrica')
  })

  it('con la zona desactivada no la enciende desde la fila: abre la ventana', async () => {
    servidor([{ ...ZONA, geofenceId: 'vieja', enabled: false }])
    pantalla()
    const renglon = await fila('Vigilar puerto')
    await within(renglon).findByText(/no vigila mientras siga así/)
    await elegirAccion('Vigilar puerto', 'Activar')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(llamadas('PUT')).toHaveLength(0)
  })

  it('una regla sin los campos nuevos o sin lista de zonas se muestra igual', async () => {
    const { geofenceId: _g, horario: _h, ...antigua } = ZONA
    servidor([antigua, { ...ZONA, id: 'z3', name: 'Otra', horario: null }])
    pantalla(['GESTIONAR_ALERTAS'])

    expect(await screen.findAllByText('Entrada a la zona elegida · a cualquier hora')).toHaveLength(
      2,
    )
  })
})
