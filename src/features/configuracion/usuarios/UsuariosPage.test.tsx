import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLAVE_PERFIL } from '../../perfil/clavePerfil'
import { ToastProvider } from '../../../shared/ui/Toast'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { UsuariosPage } from './UsuariosPage'

const ANA = {
  id: 'u1',
  email: 'ana@atlas.demo',
  fullName: 'Ana Yo',
  role: 'ADMIN',
  active: true,
  createdAt: null,
  phone: null,
  jobTitle: null,
  lastLoginAt: '2026-12-20T14:00:00Z',
  mustChangePassword: false,
  temporaryPasswordExpiresAt: null,
}
const LUIS = {
  ...ANA,
  id: 'u2',
  email: 'luis@atlas.demo',
  fullName: 'Luis Paz',
  role: 'DESPACHADOR',
  phone: '0991234567',
  jobTitle: 'Jefe de patio',
}
const LUIS_DETALLE = { ...LUIS, document: '1710034065' }
const OLGA = { ...ANA, id: 'u3', email: 'olga@atlas.demo', fullName: 'Olga Ruiz', active: false }
const ROLES = [
  ['ADMIN', 'Administrador'],
  ['DESPACHADOR', 'Despachador'],
  ['SUPERVISOR', 'Supervisor'],
].map(([code, name]) => ({ code, name, description: code, permissions: [] }))

let cliente: QueryClient
let llamadas: { url: string; method: string; body: unknown }[]

function servidor(extra: (url: string, method: string) => Response | undefined = () => undefined) {
  fetchMock.mockImplementation((entrada, init) => {
    const url = String(entrada).replace(/^.*?(?=\/(users|roles))/, '')
    const method = init?.method ?? 'GET'
    llamadas.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const propia = extra(url, method)
    if (propia) return Promise.resolve(propia)
    if (url.startsWith('/users?')) {
      return Promise.resolve(respuestaJson({ items: [ANA, LUIS, OLGA], total: 3 }))
    }
    if (url.startsWith('/roles?')) return Promise.resolve(respuestaJson({ items: ROLES, total: 3 }))
    return Promise.resolve(respuestaJson({}, 404))
  })
}

function montar() {
  cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={cliente}>
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Usuarios', grupo: 'Acceso', permiso: 'GESTIONAR_USUARIOS' }}
          >
            <UsuariosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const ventana = () => within(screen.getByRole('dialog'))
const escribir = (etiqueta: RegExp, value: string) =>
  fireEvent.change(ventana().getByLabelText(etiqueta), { target: { value } })
const filaDe = (correo: string) => within(screen.getByText(correo).closest('tr') as HTMLElement)
const enviados = (method: string) => llamadas.filter((l) => l.method === method)

async function conLista() {
  montar()
  await screen.findByText('Luis Paz')
}

async function editar(correo = 'luis@atlas.demo') {
  fireEvent.click(screen.getByRole('button', { name: `Editar ${correo}` }))
  await waitFor(() => expect(ventana().getByLabelText(/Nombre completo/)).toBeInTheDocument())
}

function elegirEnMas(correo: string, accion: string) {
  fireEvent.click(screen.getByRole('button', { name: `Más acciones de ${correo}` }))
  fireEvent.click(screen.getByRole('menuitem', { name: accion }))
}

/** `GET` y `PUT /users/u2`. */
const conDetalle = (url: string) => (url === '/users/u2' ? respuestaJson(LUIS_DETALLE) : undefined)

describe('UsuariosPage', () => {
  beforeEach(() => {
    llamadas = []
    vi.stubGlobal('fetch', fetchMock)
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_USUARIOS'], 'ADMIN', 'u1'))
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('muestra un rol creado a mano por su nombre en la fila, el filtro y el alta', async () => {
    const rol = { code: 'JEFE_BODEGA', name: 'Jefatura de bodega', description: 'x' }
    servidor((url) =>
      url.startsWith('/roles?')
        ? respuestaJson({ items: [...ROLES, { ...rol, permissions: [] }], total: 4 })
        : undefined,
    )
    montar()
    await screen.findByText('Luis Paz')

    const opcion = { name: 'Jefatura de bodega' }
    const filtro = within(screen.getByLabelText('Rol'))
    expect(await filtro.findByRole('option', opcion)).toHaveValue('JEFE_BODEGA')
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    expect(within(screen.getByRole('dialog')).getByRole('option', opcion)).toHaveValue(
      'JEFE_BODEGA',
    )
  })

  it('lista usuarios con rol en español y filtra por estado y búsqueda', async () => {
    servidor()
    montar()

    expect(await screen.findByText('Luis Paz')).toBeInTheDocument()
    expect(filaDe('luis@atlas.demo').getByText('Despachador')).toBeInTheDocument()

    expect(llamadas.filter((l) => l.url.startsWith('/users?'))[0]?.url).toContain('page=0&size=200')

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Olga Ruiz')).toBeInTheDocument()
    expect(screen.queryByText('Luis Paz')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'DESPACHADOR' } })
    expect(screen.getByText('Luis Paz')).toBeInTheDocument()
    expect(screen.queryByText('Ana Admin')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Buscar nombre o correo'), { target: { value: 'olga' } })
    await waitFor(() => expect(screen.queryByText('Luis Paz')).not.toBeInTheDocument())
    expect(screen.getByText('Olga Ruiz')).toBeInTheDocument()
  })

  it('crear usuario muestra la temporal una vez y desaparece al cerrar', async () => {
    servidor((url, method) =>
      url === '/users' && method === 'POST'
        ? respuestaJson(
            {
              user: {
                ...LUIS,
                id: 'u9',
                email: 'nuevo@atlas.demo',
                temporaryPasswordExpiresAt: '2026-12-30T15:00:00Z',
              },
              temporaryPassword: 'Tmp-1234',
            },
            201,
          )
        : undefined,
    )
    montar()
    await screen.findByText('Luis Paz')

    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Nuevo Uno' } })
    fireEvent.change(screen.getByLabelText(/Correo/), { target: { value: 'nuevo@atlas.demo' } })
    escribir(/Rol/, 'SUPERVISOR')
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear usuario' }),
    )

    const aviso = await screen.findByRole('status', { name: /^Contraseña temporal de/ })
    expect(within(aviso).getByText('Tmp-1234')).toBeInTheDocument()
    expect(within(aviso).getByText(/no se vuelve a mostrar/)).toBeInTheDocument()
    expect(llamadas.find((l) => l.method === 'POST')?.body).toEqual({
      email: 'nuevo@atlas.demo',
      fullName: 'Nuevo Uno',
      role: 'SUPERVISOR',
      phone: null,
      jobTitle: null,
      document: null,
    })
    expect(within(aviso).getByText(/Vence el 30\/12\/26/)).toBeInTheDocument()
    expect(
      JSON.stringify(
        cliente
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('Tmp-1234')
    expect(cliente.getMutationCache().getAll()).toHaveLength(0)
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('Tmp-1234')

    fireEvent.click(within(aviso).getByRole('button', { name: 'Copiar' }))
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Tmp-1234'))

    fireEvent.click(within(aviso).getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByText('Tmp-1234')).not.toBeInTheDocument()
  })

  it('correo inválido: error en línea y Crear usuario deshabilitado', async () => {
    servidor()
    montar()
    await screen.findByText('Luis Paz')
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Nuevo Uno' } })
    const correo = screen.getByLabelText(/Correo/)
    escribir(/Rol/, 'DESPACHADOR')
    fireEvent.change(correo, { target: { value: 'nuevo@atlas' } })
    fireEvent.blur(correo)
    expect(screen.getByText(/Correo inválido/)).toBeInTheDocument()
    const crear = within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear usuario' })
    expect(crear).toBeDisabled()
    fireEvent.change(correo, { target: { value: 'nuevo@atlas.demo' } })
    expect(crear).toBeEnabled()
  })

  it('al crear no propone ningún rol y obliga a elegirlo', async () => {
    servidor()
    await conLista()
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    escribir(/Nombre completo/, 'Nuevo Uno')
    escribir(/Correo/, 'nuevo@atlas.demo')
    const rol = ventana().getByLabelText(/Rol/)
    const crear = ventana().getByRole('button', { name: 'Crear usuario' })

    expect(await ventana().findByRole('option', { name: 'Administrador' })).toBeInTheDocument()
    expect(rol).toHaveValue('')
    expect(crear).toBeDisabled()
    fireEvent.blur(rol)
    expect(rol).toHaveAttribute('aria-invalid', 'true')

    escribir(/Rol/, 'DESPACHADOR')
    expect(crear).toBeEnabled()
  })

  it('muestra cargo, teléfono y último acceso, y avisa de quien nunca entró', async () => {
    servidor((url) =>
      url.startsWith('/users?')
        ? respuestaJson({
            items: [
              LUIS,
              {
                ...ANA,
                lastLoginAt: null,
                mustChangePassword: true,
                temporaryPasswordExpiresAt: '2020-01-01T00:00:00Z',
              },
            ],
            total: 2,
          })
        : undefined,
    )
    await conLista()

    const luis = filaDe('luis@atlas.demo')
    expect(luis.getByText('Jefe de patio')).toBeInTheDocument()
    expect(luis.getByText('0991234567')).toBeInTheDocument()
    expect(luis.getByText(/20\/12\/26/)).toBeInTheDocument()
    expect(luis.queryByText('Contraseña temporal vencida')).not.toBeInTheDocument()
    const ana = filaDe('ana@atlas.demo')
    expect(ana.getByText('Nunca entró')).toBeInTheDocument()
    expect(ana.getByText('Contraseña temporal vencida')).toBeInTheDocument()
  })

  it('el celular y la cédula son opcionales, se validan y el celular viaja como 09', async () => {
    servidor((url, method) =>
      url === '/users' && method === 'POST'
        ? respuestaJson({ user: LUIS, temporaryPassword: 'Tmp-1' }, 201)
        : undefined,
    )
    await conLista()
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    escribir(/Nombre completo/, 'Nuevo Uno')
    escribir(/Correo/, 'nuevo@atlas.demo')
    escribir(/Rol/, 'DESPACHADOR')
    const crear = ventana().getByRole('button', { name: 'Crear usuario' })
    expect(crear).toBeEnabled()

    const celular = ventana().getByLabelText('Teléfono celular')
    escribir(/Teléfono/, '08a1234')
    fireEvent.blur(celular)
    expect(celular).toHaveValue('081234')
    expect(celular).toHaveAttribute('inputmode', 'tel')
    expect(ventana().getByText(/Celular inválido/)).toBeInTheDocument()
    expect(crear).toBeDisabled()
    escribir(/Teléfono/, '+593 99 123 4567')
    const cedula = ventana().getByLabelText('Cédula')
    escribir(/Cédula/, '1710034060')
    fireEvent.blur(cedula)
    expect(ventana().getByText(/Cédula inválida/)).toBeInTheDocument()
    expect(crear).toBeDisabled()
    escribir(/Cédula/, '171003406-5')
    escribir(/Cargo/, ' Jefe de patio ')
    fireEvent.click(crear)

    await waitFor(() => expect(enviados('POST')).toHaveLength(1))
    expect(enviados('POST')[0]?.body).toMatchObject({
      phone: '0991234567',
      jobTitle: 'Jefe de patio',
      document: '1710034065',
    })
  })

  it('editar espera el detalle y conserva la cédula que la lista no trae', async () => {
    servidor(conDetalle)
    await conLista()

    fireEvent.click(screen.getByRole('button', { name: 'Editar luis@atlas.demo' }))
    expect(ventana().getByRole('status')).toHaveTextContent('Cargando los datos…')
    expect(ventana().getByRole('button', { name: 'Guardar' })).toBeDisabled()

    expect(await screen.findByLabelText('Cédula')).toHaveValue('1710034065')
    escribir(/Cargo/, 'Supervisor de patio')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(enviados('PUT').map((l) => [l.url, l.body])).toEqual([
      [
        '/users/u2',
        {
          email: 'luis@atlas.demo',
          fullName: 'Luis Paz',
          role: 'DESPACHADOR',
          phone: '0991234567',
          jobTitle: 'Supervisor de patio',
          document: '1710034065',
        },
      ],
    ])
  })

  it('si no carga el detalle no deja guardar y permite reintentar', async () => {
    let falla = true
    servidor((url) => {
      if (url !== '/users/u2') return undefined
      return falla ? respuestaJson({ detail: 'caído' }, 500) : respuestaJson(LUIS_DETALLE)
    })
    await conLista()
    fireEvent.click(screen.getByRole('button', { name: 'Editar luis@atlas.demo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos')
    expect(ventana().getByRole('button', { name: 'Guardar' })).toBeDisabled()
    expect(ventana().queryByLabelText('Cédula')).not.toBeInTheDocument()

    falla = false
    const reintentar = ventana().getByRole('button', { name: 'Reintentar' })
    reintentar.focus()
    fireEvent.click(reintentar)
    expect(screen.getByRole('dialog')).toHaveFocus()
    expect(await screen.findByLabelText('Cédula')).toHaveValue('1710034065')
    expect(enviados('PUT')).toHaveLength(0)
  })

  it('cambiar el rol pide confirmar con el anterior y el nuevo', async () => {
    servidor(conDetalle)
    await conLista()
    await editar()
    escribir(/Rol/, 'SUPERVISOR')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))

    const confirmacion = screen.getByRole('alertdialog', { name: 'Cambiar rol' })
    expect(confirmacion).toHaveAccessibleDescription(
      'El rol de Luis Paz pasará de Despachador a Supervisor. El cambio rige en 15 minutos como máximo.',
    )
    fireEvent.click(within(confirmacion).getByRole('button', { name: 'Cancelar' }))
    expect(enviados('PUT')).toHaveLength(0)
    expect(ventana().getByLabelText(/Rol/)).toHaveValue('SUPERVISOR')

    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar y guardar' }))

    await waitFor(() => expect(enviados('PUT')).toHaveLength(1))
    expect(enviados('PUT')[0]?.body).toMatchObject({ role: 'SUPERVISOR' })
  })

  it('un error al guardar conserva lo escrito', async () => {
    servidor((url, method) => {
      if (url !== '/users/u2') return undefined
      return method === 'PUT'
        ? respuestaJson({ detail: 'Ya existe un usuario con ese correo' }, 409)
        : respuestaJson(LUIS_DETALLE)
    })
    await conLista()
    await editar()
    escribir(/Correo/, 'ana@atlas.demo')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un usuario')
    expect(ventana().getByLabelText(/Correo/)).toHaveValue('ana@atlas.demo')
    expect(ventana().getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('tras un error, el foco va al campo señalado o al mensaje general', async () => {
    let campo = true
    servidor((url, method) => {
      if (url !== '/users/u2') return undefined
      if (method !== 'PUT') return respuestaJson(LUIS_DETALLE)
      return respuestaJson(
        { detail: 'Ese correo ya existe', ...(campo && { field: 'email' }) },
        409,
      )
    })
    await conLista()
    await editar()
    escribir(/Rol/, 'SUPERVISOR')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar y guardar' }))

    await waitFor(() => expect(ventana().getByLabelText(/Correo/)).toHaveFocus())

    campo = false
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar y guardar' }))
    await waitFor(() => expect(ventana().getByText('Ese correo ya existe')).toHaveFocus())
  })

  it('señala al cargar los datos guardados que ya no son válidos', async () => {
    servidor((url) =>
      url === '/users/u2'
        ? respuestaJson({ ...LUIS_DETALLE, fullName: 'Luis 2', phone: '022345678' })
        : undefined,
    )
    await conLista()
    await editar()

    expect(ventana().getByText(/admite solo letras/)).toBeInTheDocument()
    expect(ventana().getByText(/Celular inválido/)).toBeInTheDocument()
    expect(ventana().getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('quien se edita a sí mismo no cambia su rol y se le actualiza el perfil', async () => {
    servidor((url) => (url === '/users/u1' ? respuestaJson({ ...ANA, document: null }) : undefined))
    await conLista()
    const invalidar = vi.spyOn(cliente, 'invalidateQueries')
    await editar('ana@atlas.demo')

    const rol = ventana().getByLabelText(/Rol/)
    expect(rol).toBeDisabled()
    expect(rol).toHaveAccessibleDescription('No puedes cambiar tu propio rol.')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(invalidar).toHaveBeenCalledWith({ queryKey: CLAVE_PERFIL }))
  })

  it('desactiva con confirmación desde «Más» y no deja desactivarse a sí mismo', async () => {
    servidor((url, method) =>
      url === '/users/u2/deactivate' && method === 'POST'
        ? respuestaJson({ ...LUIS, active: false })
        : undefined,
    )
    await conLista()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de ana@atlas.demo' }))
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Sesiones'])
    elegirEnMas('luis@atlas.demo', 'Desactivar')
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Desactivar' }),
    )

    await waitFor(() =>
      expect(enviados('POST').map((l) => l.url)).toEqual(['/users/u2/deactivate']),
    )
  })

  it('restablece tras confirmar y muestra la temporal una sola vez, con su vencimiento', async () => {
    servidor((url, method) =>
      url === '/users/u2/reset-password' && method === 'POST'
        ? respuestaJson({
            user: { ...LUIS, temporaryPasswordExpiresAt: '2026-12-30T15:00:00Z' },
            temporaryPassword: 'Nueva-77',
          })
        : undefined,
    )
    await conLista()

    elegirEnMas('luis@atlas.demo', 'Restablecer contraseña')
    const confirmacion = screen.getByRole('alertdialog', { name: 'Restablecer contraseña' })
    expect(confirmacion).toHaveAccessibleDescription(/se cerrarán sus sesiones/)
    expect(enviados('POST')).toHaveLength(0)
    fireEvent.click(within(confirmacion).getByRole('button', { name: 'Restablecer' }))

    const aviso = await screen.findByRole('status', { name: /^Contraseña temporal de/ })
    expect(within(aviso).getByText('Nueva-77')).toBeInTheDocument()
    expect(within(aviso).getByText(/Vence el 30\/12\/26/)).toBeInTheDocument()
    expect(cliente.getMutationCache().getAll()).toHaveLength(0)
    expect(
      JSON.stringify(
        cliente
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('Nueva-77')
    fireEvent.click(within(aviso).getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByText('Nueva-77')).not.toBeInTheDocument()
  })

  it('guarda un aviso por usuario, con la última clave, y enfoca el recién generado', async () => {
    let numero = 0
    servidor((url, method) => {
      const [, , id, accion] = url.split('/')
      if (method !== 'POST' || accion !== 'reset-password') return undefined
      return respuestaJson({
        user: id === 'u2' ? LUIS : { ...LUIS, id, email: 'eva@atlas.demo' },
        temporaryPassword: `Clave-${++numero}`,
      })
    })
    const eva = { ...LUIS, id: 'u4', email: 'eva@atlas.demo', fullName: 'Eva Sol' }
    const normal = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((entrada, init) =>
      String(entrada).includes('/users?')
        ? Promise.resolve(respuestaJson({ items: [LUIS, eva], total: 2 }))
        : normal(entrada, init),
    )
    await conLista()
    const restablecer = async (correo: string, clave: string) => {
      screen.getByRole('button', { name: `Más acciones de ${correo}` }).focus()
      elegirEnMas(correo, 'Restablecer contraseña')
      fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }))
      await screen.findByText(clave)
    }
    const aviso = (correo: string) =>
      screen.getByRole('status', { name: `Contraseña temporal de ${correo}` })

    await restablecer('luis@atlas.demo', 'Clave-1')
    await waitFor(() => expect(aviso('luis@atlas.demo')).toHaveFocus())
    await restablecer('eva@atlas.demo', 'Clave-2')
    await waitFor(() => expect(aviso('eva@atlas.demo')).toHaveFocus())
    expect(screen.getByText('Clave-1')).toBeInTheDocument()
    await restablecer('luis@atlas.demo', 'Clave-3')
    await waitFor(() => expect(aviso('luis@atlas.demo')).toHaveFocus())
    expect(screen.queryByText('Clave-1')).not.toBeInTheDocument()

    fireEvent.click(within(aviso('luis@atlas.demo')).getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByText('Clave-3')).not.toBeInTheDocument()
    expect(screen.getByText('Clave-2')).toBeInTheDocument()
  })

  it('tras crear, el foco termina en el aviso', async () => {
    servidor((url, method) =>
      url === '/users' && method === 'POST'
        ? respuestaJson({ user: LUIS, temporaryPassword: 'Tmp-5' }, 201)
        : undefined,
    )
    await conLista()
    const crear = screen.getByRole('button', { name: 'Crear usuario' })
    crear.focus()
    fireEvent.click(crear)
    escribir(/Nombre completo/, 'Nuevo Uno')
    escribir(/Correo/, 'nuevo@atlas.demo')
    escribir(/Rol/, 'DESPACHADOR')
    fireEvent.click(ventana().getByRole('button', { name: 'Crear usuario' }))

    const aviso = await screen.findByRole('status', { name: /^Contraseña temporal de/ })
    await waitFor(() => expect(aviso).toHaveFocus())
  })

  it('no ofrece restablecer a un usuario inactivo', async () => {
    servidor()
    await conLista()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de olga@atlas.demo' }))

    expect(
      screen.queryByRole('menuitem', { name: 'Restablecer contraseña' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Reactivar' })).toBeInTheDocument()
  })

  it('reactivar muestra la temporal nueva', async () => {
    servidor((url, method) =>
      url.startsWith('/users/u3/reactivate') && method === 'POST'
        ? respuestaJson({ user: { ...OLGA, active: true }, temporaryPassword: 'Otra-9' })
        : undefined,
    )
    await conLista()

    elegirEnMas('olga@atlas.demo', 'Reactivar')
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )

    expect(await screen.findByText('Otra-9')).toBeInTheDocument()
  })

  it('el nombre solo admite letras y el correo no admite espacios', async () => {
    servidor()
    montar()
    await screen.findByText('Luis Paz')
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    const nombre = screen.getByLabelText(/Nombre completo/)
    const correo = screen.getByLabelText(/Correo/)
    fireEvent.change(nombre, { target: { value: "Juan2 O'Connor" } })
    fireEvent.change(correo, { target: { value: ' juan @atlas.demo ' } })

    expect(nombre).toHaveValue("Juan O'Connor")
    expect(nombre).toHaveAttribute('maxlength', '120')
    expect(correo).toHaveValue('juan@atlas.demo')
    expect(correo).toHaveAttribute('maxlength', '254')
  })
})

describe('UsuariosPage · sesiones', () => {
  const SESION = {
    id: 's1',
    startedAt: '2026-12-26T13:00:00Z',
    lastActivityAt: '2026-12-27T13:00:00Z',
    expiresAt: '2027-01-02T13:00:00Z',
    ip: '10.0.0.5',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/141.0 Safari/537.36',
  }
  const RARA = { ...SESION, id: 's2', ip: null, userAgent: null }

  beforeEach(() => {
    llamadas = []
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_USUARIOS'], 'ADMIN', 'u1'))
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  /** Un servidor que olvida las sesiones que se le mandan cerrar. */
  function conSesiones(iniciales = [SESION, RARA], usuario = 'u2') {
    let abiertas = iniciales
    servidor((url, method) => {
      const base = `/users/${usuario}/sessions`
      if (!url.startsWith(base)) return undefined
      if (method === 'GET') return respuestaJson(abiertas)
      abiertas = url === base ? [] : abiertas.filter((s) => url !== `${base}/${s.id}`)
      return new Response(null, { status: 204 })
    })
  }

  async function abrir(correo = 'luis@atlas.demo') {
    await conLista()
    const mas = screen.getByRole('button', { name: `Más acciones de ${correo}` })
    mas.focus()
    elegirEnMas(correo, 'Sesiones')
    return mas
  }

  it('muestra dispositivo, IP y fechas, también si el navegador no se reconoce', async () => {
    conSesiones()
    await abrir()

    const lista = await screen.findByRole('list', { name: 'Sesiones abiertas' })
    expect(within(lista).getByText('Chrome en Windows')).toBeInTheDocument()
    expect(within(lista).getByText('Dispositivo desconocido')).toBeInTheDocument()
    expect(within(lista).getByText('10.0.0.5')).toBeInTheDocument()
    expect(within(lista).getByText('Sin registrar')).toBeInTheDocument()
    expect(ventana().getByText(/hasta 15 minutos/)).toBeInTheDocument()
    expect(ventana().queryByText(/incluye esta/)).not.toBeInTheDocument()
  })

  it('cierra una sesión con confirmación y el foco sigue en la ventana', async () => {
    conSesiones()
    await abrir()
    const boton = await screen.findByRole('button', { name: /Cerrar sesión de Chrome en Windows/ })
    boton.focus()
    fireEvent.click(boton)
    expect(enviados('DELETE')).toHaveLength(0)

    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cerrar sesión' }),
    )

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(enviados('DELETE').map((l) => l.url)).toEqual(['/users/u2/sessions/s1'])
    expect(screen.queryByText('Chrome en Windows')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
  })

  it('cierra todas y lo dice cuando no queda ninguna', async () => {
    conSesiones()
    await abrir()
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar todas' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cerrar todas' }),
    )

    expect(await screen.findByText('No tiene sesiones abiertas.')).toBeInTheDocument()
    expect(enviados('DELETE').map((l) => l.url)).toEqual(['/users/u2/sessions'])
    expect(screen.queryByRole('button', { name: 'Cerrar todas' })).not.toBeInTheDocument()
  })

  it('avisa de que cerrar todas las propias incluye la actual', async () => {
    conSesiones([SESION], 'u1')
    await abrir('ana@atlas.demo')

    expect(await ventana().findByText(/«Cerrar todas» incluye esta/)).toBeInTheDocument()
  })

  it('si no cargan permite reintentar, y al cerrar devuelve el foco a «Más»', async () => {
    let falla = true
    servidor((url) => {
      if (url !== '/users/u2/sessions') return undefined
      return falla ? respuestaJson({ detail: 'caído' }, 500) : respuestaJson([])
    })
    const mas = await abrir()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar')
    falla = false
    const reintentar = ventana().getByRole('button', { name: 'Reintentar' })
    reintentar.focus()
    fireEvent.click(reintentar)
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    expect(await screen.findByText('No tiene sesiones abiertas.')).toBeInTheDocument()

    fireEvent.click(ventana().getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mas).toHaveFocus()
  })
})

describe('UsuariosPage · petición en curso', () => {
  beforeEach(() => {
    llamadas = []
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_USUARIOS'], 'ADMIN', 'u1'))
  })
  afterEach(() => {
    vi.useRealTimers()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  /** La escritura queda colgada hasta que la prueba la resuelva o se agote su plazo. */
  function colgada() {
    const control: { fallar: () => void } = { fallar: () => {} }
    servidor(conDetalle)
    const normal = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((entrada, init) => {
      if ((init?.method ?? 'GET') === 'GET') return normal(entrada, init)
      return new Promise<Response>((_, rechazar) => {
        control.fallar = () => rechazar(new TypeError('Failed to fetch'))
        init?.signal?.addEventListener('abort', () => rechazar(init.signal?.reason))
      })
    })
    return control
  }

  async function guardando() {
    await conLista()
    await editar()
    escribir(/Cargo/, 'Otro')
    fireEvent.click(ventana().getByRole('button', { name: 'Guardar' }))
    return screen.getByRole('dialog')
  }

  it('al guardar no se cierra hasta que responda, y un fallo de red devuelve el control', async () => {
    const peticion = colgada()
    const dialogo = await guardando()

    expect(ventana().getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    expect(ventana().getByRole('button', { name: 'Cerrar' })).toBeDisabled()
    fireEvent.keyDown(dialogo, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    peticion.fallar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar')
    expect(ventana().getByRole('button', { name: 'Cancelar' })).toBeEnabled()
  })

  it('una petición colgada se corta sola', async () => {
    colgada()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await guardando()

    await act(() => vi.advanceTimersByTimeAsync(15_000))

    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor tardó demasiado.')
    expect(ventana().getByRole('button', { name: 'Cancelar' })).toBeEnabled()
  })

  it('una confirmación en curso no se cancela', async () => {
    const peticion = colgada()
    await conLista()
    elegirEnMas('luis@atlas.demo', 'Restablecer contraseña')
    fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }))

    const caja = screen.getByRole('alertdialog')
    expect(within(caja).getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    fireEvent.keyDown(caja, { key: 'Escape' })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    peticion.fallar()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('mientras cierra una sesión no se cierra la ventana', async () => {
    const peticion = colgada()
    const escrituras = fetchMock.getMockImplementation()!
    const sesion = { id: 's1', startedAt: '2026-12-26T13:00:00Z', ip: null, userAgent: null }
    fetchMock.mockImplementation((entrada, init) =>
      String(entrada).endsWith('/sessions') && (init?.method ?? 'GET') === 'GET'
        ? Promise.resolve(respuestaJson([{ ...sesion, lastActivityAt: sesion.startedAt }]))
        : escrituras(entrada, init),
    )
    await conLista()
    elegirEnMas('luis@atlas.demo', 'Sesiones')
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar todas' }))
    const caja = screen.getByRole('alertdialog')
    fireEvent.click(within(caja).getByRole('button', { name: 'Cerrar todas' }))

    expect(ventana().getByRole('button', { name: 'Entendido' })).toBeDisabled()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    peticion.fallar()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(ventana().getByRole('button', { name: 'Entendido' })).toBeEnabled()
  })
})
