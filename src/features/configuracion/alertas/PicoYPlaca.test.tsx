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

const CENTRO = { id: 'z1', name: 'Centro de Quito', active: true, fleetWide: false }
const TODA = { id: 'z2', name: 'Toda la ciudad', active: true, fleetWide: true }
const VIEJA = { id: 'z3', name: 'Perímetro viejo', active: false, fleetWide: false }
const TIPOS = [
  { code: 'MOTO', name: 'Moto', active: true },
  { code: 'CAMION', name: 'Camión', active: true },
  { code: 'TRICICLO', name: 'Triciclo', active: false },
]
const TODOS = ['GESTIONAR_ALERTAS', 'VER_OPERACION']
const ACTIVA = { ...PICO_INICIAL, enabled: true, geofenceId: 'z1' }

const pagina = (items: unknown[]) =>
  respuestaJson({ items, page: 0, size: 200, total: items.length })

function servidor(config: object = PICO_INICIAL, escritura?: () => Response) {
  fetchMock.mockImplementation((url, init) => {
    const ruta = String(url)
    if (ruta.includes('/vehicle-types')) return Promise.resolve(pagina(TIPOS))
    if (ruta.includes('/geofences')) return Promise.resolve(pagina([CENTRO, TODA, VIEJA]))
    if (init?.method === 'PUT' && escritura) return Promise.resolve(escritura())
    return Promise.resolve(respuestaJson(ruta.includes('/pico-y-placa') ? config : []))
  })
}

function pantalla(permisos = TODOS) {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastProvider>
        <MemoryRouter>
          <SeccionContext
            value={{
              etiqueta: 'Reglas de alerta',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ALERTAS',
            }}
          >
            <ReglasAlertaPage />
          </SeccionContext>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

async function abrir() {
  fireEvent.click(await screen.findByRole('button', { name: 'Editar Pico y placa' }))
  return screen.getByRole('dialog')
}

const llamadas = (parte: string) => fetchMock.mock.calls.filter(([u]) => String(u).includes(parte))
const puts = () => fetchMock.mock.calls.filter(([, i]) => i?.method === 'PUT')
const cuerpo = () => JSON.parse(String(puts()[0]![1]!.body))
const guardar = () => within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' })
const casillaActiva = () => screen.getByRole('checkbox', { name: 'Activa' })
const campoZona = () => screen.getByRole('combobox', { name: 'Zona' })
const zonasCargadas = () =>
  waitFor(() => expect(campoZona()).not.toHaveAttribute('placeholder', 'Cargando…'))
/** `null` quita la elegida. */
const elegirZona = async (nombre: RegExp | null) => {
  await zonasCargadas()
  if (!nombre) {
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar selección' }))
    return
  }
  fireEvent.click(campoZona())
  fireEvent.click(screen.getByRole('option', { name: nombre }))
}
const franja = (n: number) => within(screen.getByRole('group', { name: `Franja ${n}` }))
const horas = (n: number, inicio: string, fin: string) => {
  fireEvent.change(franja(n).getByLabelText('Inicio'), { target: { value: inicio } })
  fireEvent.change(franja(n).getByLabelText('Fin'), { target: { value: fin } })
  fireEvent.blur(franja(n).getByLabelText('Fin'))
}

describe('Pico y placa en Reglas de alerta', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    useSessionStore.getState().clear()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('resume la configuración de forma legible en su fila', async () => {
    servidor({ ...ACTIVA, excludedVehicleTypes: ['CAMION'] })
    pantalla()
    const renglon = await fila('Pico y placa')

    expect(within(renglon).getByText('Activa')).toBeInTheDocument()
    expect(within(renglon).getByText('De fábrica')).toBeInTheDocument()
    expect(
      await within(renglon).findByText(
        'Placa restringida en «Centro de Quito» · 06:00 a 09:30 y 16:00 a 20:00',
      ),
    ).toBeInTheDocument()
    expect(await within(renglon).findByText('Toda la flota, salvo Camión')).toBeInTheDocument()
    expect(within(renglon).getByText('Media')).toBeInTheDocument()
  })

  it('apagada, sin zona y sin dígitos lo dice', async () => {
    servidor({ ...PICO_INICIAL, digitsByDay: {} })
    pantalla()
    const renglon = await fila('Pico y placa')

    expect(within(renglon).getByText('Inactiva')).toBeInTheDocument()
    expect(within(renglon).getByText(/^Sin zona elegida/)).toBeInTheDocument()
    expect(within(renglon).getByText('Toda la flota')).toBeInTheDocument()
    expect(within(renglon).getByText('Ningún día tiene restricción')).toBeInTheDocument()
  })

  it('la ventana conserva la fecha de actualización', async () => {
    servidor({ ...ACTIVA, updatedAt: '2026-12-26T15:00:00Z' })
    pantalla()
    const dialogo = await abrir()

    expect(within(dialogo).getByText(/Actualizada/)).toBeInTheDocument()
  })

  it('desactiva desde la fila tras confirmar, sin perder la configuración', async () => {
    servidor({ ...ACTIVA, updatedAt: '2026-12-26T15:00:00Z' }, () => respuestaJson(PICO_INICIAL))
    pantalla()
    await within(await fila('Pico y placa')).findByText(/Centro de Quito/)
    await elegirAccion('Pico y placa', 'Desactivar')
    expect(screen.getByRole('alertdialog')).toHaveTextContent('circule restringido')
    confirmar('Desactivar')

    expect(await screen.findByText('Pico y placa desactivado')).toBeInTheDocument()
    expect(cuerpo()).toEqual({
      enabled: false,
      severity: 'MEDIUM',
      geofenceId: 'z1',
      timeRanges: PICO_INICIAL.timeRanges,
      digitsByDay: PICO_INICIAL.digitsByDay,
      excludedVehicleTypes: [],
    })
  })

  it.each([
    ['sin zona', PICO_INICIAL, 'Activar'],
    ['con la zona inactiva', { ...PICO_INICIAL, geofenceId: 'z3' }, 'Activar'],
  ])('%s, activar desde la fila abre la ventana', async (_caso, config, accion) => {
    servidor(config)
    pantalla()
    await fila('Pico y placa')
    if (config.geofenceId) await screen.findByText(/está inactiva/)
    await elegirAccion('Pico y placa', accion)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(puts()).toHaveLength(0)
  })

  it('no deja activar sin zona, lo explica y enlaza a Feriados', async () => {
    servidor()
    pantalla()
    await abrir()

    expect(casillaActiva()).toBeDisabled()
    expect(casillaActiva()).toHaveAccessibleDescription(/elige primero la zona/)
    expect(screen.getByText(/confírmalos con la AMT/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Feriados' })).toHaveAttribute(
      'href',
      '/configuracion/feriados',
    )
    await elegirZona(/^Centro de Quito/)
    expect(casillaActiva()).toBeEnabled()
    fireEvent.click(casillaActiva())
    await elegirZona(null)
    expect(screen.getByText('No se puede activar sin elegir la zona')).toBeInTheDocument()
    expect(guardar()).toBeDisabled()
  })

  it('guarda con PUT todo lo elegido', async () => {
    servidor(PICO_INICIAL, () => respuestaJson(ACTIVA))
    pantalla()
    await abrir()
    await elegirZona(/^Centro de Quito/)
    fireEvent.click(casillaActiva())
    fireEvent.click(screen.getByRole('button', { name: 'Quitar franja 2' }))
    horas(1, '07:00', '10:00')
    fireEvent.click(screen.getByRole('button', { name: 'Lunes, dígito 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sábado, dígito 5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sábado, dígito 0' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Moto' }))
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Gravedad'), {
      target: { value: 'HIGH' },
    })
    fireEvent.click(guardar())

    expect(await screen.findByText('Pico y placa guardado')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(String(puts()[0]![0])).toMatch(/\/alert-rules\/pico-y-placa$/)
    expect(cuerpo()).toEqual({
      enabled: true,
      severity: 'HIGH',
      geofenceId: 'z1',
      timeRanges: [{ start: '07:00', end: '10:00' }],
      digitsByDay: {
        MONDAY: [1],
        TUESDAY: [3, 4],
        WEDNESDAY: [5, 6],
        THURSDAY: [7, 8],
        FRIDAY: [0, 9],
        SATURDAY: [0, 5],
      },
      excludedVehicleTypes: ['MOTO'],
    })
  })

  it('al guardar refresca las reglas y el aviso de la torre', async () => {
    const invalidar = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    servidor(ACTIVA, () => respuestaJson(ACTIVA))
    pantalla()
    await abrir()
    await zonasCargadas()
    fireEvent.click(guardar())

    await screen.findByText('Pico y placa guardado')
    for (const queryKey of [
      ['configuracion', 'pico-y-placa'],
      ['configuracion', 'reglas-alerta'],
      ['pico-y-placa', 'aviso'],
    ])
      expect(invalidar).toHaveBeenCalledWith({ queryKey })
    invalidar.mockRestore()
  })

  it('valida las franjas: fin posterior, sin solape y entre una y seis', async () => {
    servidor()
    pantalla()
    await abrir()

    horas(1, '10:00', '09:00')
    expect(franja(1).getByLabelText('Fin')).toHaveAccessibleDescription(
      'El fin debe ser posterior al inicio',
    )
    expect(guardar()).toBeDisabled()
    horas(1, '06:00', '17:00')
    expect(screen.getByText('Se solapa con la franja 2')).toBeInTheDocument()
    // Tocarse no es solaparse.
    horas(1, '06:00', '16:00')
    expect(screen.queryByText(/Se solapa/)).not.toBeInTheDocument()
    expect(guardar()).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Añadir franja' }))
    expect(franja(3).getByLabelText('Inicio')).toHaveFocus()
    expect(guardar()).toBeDisabled()
    fireEvent.blur(franja(3).getByLabelText('Inicio'))
    expect(screen.getByText('Indica la hora de inicio y la de fin')).toBeInTheDocument()
    for (let i = 0; i < 3; i++)
      fireEvent.click(screen.getByRole('button', { name: 'Añadir franja' }))
    expect(screen.queryByRole('button', { name: 'Añadir franja' })).not.toBeInTheDocument()

    for (let n = 6; n > 1; n--)
      fireEvent.click(screen.getByRole('button', { name: `Quitar franja ${n}` }))
    expect(screen.getByRole('button', { name: 'Quitar franja 1' })).toBeDisabled()
  })

  it('quitar una franja deja el foco dentro de la ventana', async () => {
    servidor()
    pantalla()
    const dialogo = await abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar franja 1' }))

    expect(dialogo).toContainElement(document.activeElement as HTMLElement)
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('avisa si la zona elegida vigila a toda la flota', async () => {
    servidor()
    pantalla()
    await abrir()
    await elegirZona(/^Toda la ciudad/)

    expect(screen.getByText(/marcada para toda la flota: generará/)).toHaveAttribute(
      'role',
      'status',
    )
    fireEvent.click(campoZona())
    expect(screen.queryByRole('option', { name: /Perímetro viejo/ })).not.toBeInTheDocument()
  })

  it('una zona guardada inactiva se dice y no deja guardar, ni apagando la regla', async () => {
    servidor({ ...PICO_INICIAL, geofenceId: 'z3' })
    pantalla()
    expect(await screen.findByText(/«Perímetro viejo» está inactiva/)).toBeInTheDocument()
    await abrir()

    await waitFor(() => expect(campoZona()).toHaveValue('Perímetro viejo (inactiva)'))
    expect(screen.getAllByText(/está inactiva/)).toHaveLength(2)
    expect(guardar()).toBeDisabled()
    await elegirZona(/^Centro de Quito/)
    expect(guardar()).toBeEnabled()
  })

  it('una zona guardada que ya no existe se dice', async () => {
    servidor({ ...PICO_INICIAL, geofenceId: 'borrada' })
    pantalla()
    expect(await screen.findByText(/ya no existe/)).toBeInTheDocument()
    await abrir()

    await waitFor(() => expect(campoZona()).toHaveValue('Zona que ya no existe'))
    expect(guardar()).toBeDisabled()
  })

  it('sin permiso para ver zonas avisa, no las consulta y conserva la actual', async () => {
    servidor(ACTIVA, () => respuestaJson(ACTIVA))
    pantalla(['GESTIONAR_ALERTAS'])
    const renglon = await fila('Pico y placa')
    expect(within(renglon).getByText(/en la zona elegida/)).toBeInTheDocument()
    await abrir()

    expect(screen.queryByRole('combobox', { name: 'Zona' })).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('dialog')).getByText(/«Ver mapa, flota y alertas»/),
    ).toHaveAttribute('role', 'status')
    fireEvent.click(guardar())
    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(cuerpo().geofenceId).toBe('z1')
    expect(llamadas('/geofences')).toHaveLength(0)
  })

  it('si falla la lista de zonas avisa y deja seguir', async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/pico-y-placa')
          ? respuestaJson(ACTIVA)
          : respuestaJson({ status: 500, detail: 'x' }, 500),
      ),
    )
    pantalla()
    await abrir()

    expect(await screen.findByText(/No se pudieron cargar las geocercas/)).toBeInTheDocument()
    expect(guardar()).toBeEnabled()
  })

  it('conserva los tipos excluidos que están de baja o fuera del catálogo', async () => {
    servidor({ ...ACTIVA, excludedVehicleTypes: ['TRICICLO', 'CARRETA'] }, () =>
      respuestaJson(ACTIVA),
    )
    pantalla()
    await abrir()

    expect(await screen.findByRole('checkbox', { name: 'Triciclo (de baja)' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'CARRETA' })).toBeChecked()
    fireEvent.click(guardar())
    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(cuerpo().excludedVehicleTypes).toEqual(['TRICICLO', 'CARRETA'])
  })

  it.each([
    ['geofenceId', 'La geocerca no existe o está desactivada'],
    ['timeRanges', 'Las franjas no pueden solaparse'],
    ['digitsByDay', 'No se repiten dígitos en un mismo día'],
    ['excludedVehicleTypes', 'No existe el tipo de vehículo MOTO'],
    ['severity', 'La severidad debe ser LOW, MEDIUM o HIGH'],
    ['enabled', 'No se puede activar'],
  ])('el 422 en %s se muestra y la ventana sigue abierta', async (field, detail) => {
    servidor(ACTIVA, () => respuestaJson({ status: 422, field, detail }, 422))
    pantalla()
    await abrir()
    await zonasCargadas()
    fireEvent.click(guardar())

    expect(await within(screen.getByRole('dialog')).findByText(detail)).toBeInTheDocument()
  })

  it('la validación del cuerpo se agrupa por apartado y lo ajeno sale abajo', async () => {
    servidor(ACTIVA, () =>
      respuestaJson(
        {
          status: 422,
          detail: 'Datos inválidos',
          errors: [
            { field: 'timeRanges[0].start', message: 'no debe ser nulo' },
            { field: 'otroCampo', message: 'algo más' },
          ],
        },
        422,
      ),
    )
    pantalla()
    await abrir()
    await zonasCargadas()
    fireEvent.click(guardar())

    expect(await screen.findByText('no debe ser nulo')).toBeInTheDocument()
    expect(screen.getByText('algo más')).toBeInTheDocument()
  })

  it('si no carga la configuración lo dice sin romper la página', async () => {
    fetchMock.mockResolvedValue(respuestaJson({ status: 500, detail: 'x' }, 500))
    pantalla()

    expect(
      await screen.findByText('No se pudo cargar la configuración de pico y placa.'),
    ).toBeInTheDocument()
  })
})
