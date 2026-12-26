import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { RolesPermisosPage } from './RolesPermisosPage'

const ROLES = [
  {
    code: 'ADMIN',
    name: 'Administrador',
    description: 'Acceso total',
    permissions: ['VER_OPERACION'],
  },
  {
    code: 'BODEGA',
    name: 'Bodega central',
    description: 'Jefe de bodega',
    permissions: ['VER_OPERACION'],
  },
]
const PERMISOS = [
  { code: 'VER_OPERACION', description: 'Ver mapa, flota y alertas' },
  { code: 'GESTIONAR_FLOTA', description: 'Gestionar vehículos' },
  { code: 'RECONOCER_ALERTAS', description: 'Reconocer alertas' },
]

let llamadas: { url: string; method: string; body: unknown }[]

function servidor(extra: (url: string, method: string) => Response | undefined = () => undefined) {
  fetchMock.mockImplementation((entrada, init) => {
    const url = String(entrada).replace(/^.*?(?=\/(roles|permissions))/, '')
    const method = init?.method ?? 'GET'
    llamadas.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const propia = extra(url, method)
    if (propia) return Promise.resolve(propia)
    if (url.startsWith('/roles?')) return Promise.resolve(respuestaJson({ items: ROLES, total: 2 }))
    if (url === '/permissions') return Promise.resolve(respuestaJson(PERMISOS))
    return Promise.resolve(respuestaJson({}, 404))
  })
}

function montar(cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={cliente}>
      <ToastProvider>
        <SeccionContext
          value={{ etiqueta: 'Roles y permisos', grupo: 'Acceso', permiso: 'GESTIONAR_USUARIOS' }}
        >
          <RolesPermisosPage />
        </SeccionContext>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

describe('RolesPermisosPage', () => {
  beforeEach(() => {
    llamadas = []
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('distingue roles de sistema y personalizados y no deja borrar los de sistema', async () => {
    servidor()
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /Administrador/ }))
    expect(screen.getByRole('dialog', { name: 'Editar Administrador' })).toBeInTheDocument()
    expect(screen.getByText('Sistema')).toBeInTheDocument()
    expect(screen.getByText('Personalizado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Eliminar rol' })).toBeDisabled()
    expect(screen.getByLabelText(/Ver mapa/)).toBeChecked()
    expect(screen.getByLabelText(/Gestionar vehículos/)).not.toBeChecked()
  })

  it('la lista muestra el nombre del rol y su código en segundo plano', async () => {
    servidor()
    montar()

    const tarjeta = await screen.findByRole('button', { name: /Bodega central/ })
    expect(within(tarjeta).getByText('Bodega central').tagName).toBe('STRONG')
    expect(within(tarjeta).getByText('BODEGA')).toHaveClass('acc__sub')
  })

  it('el nombre es obligatorio, lleva letras y admite 60 caracteres', async () => {
    servidor()
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    const nombre = screen.getByLabelText(/^Nombre/)
    const guardar = screen.getByRole('button', { name: 'Guardar rol' })
    expect(nombre).toHaveValue('Bodega central')
    expect(nombre).toHaveAttribute('maxlength', '60')

    fireEvent.change(nombre, { target: { value: '  ' } })
    fireEvent.blur(nombre)
    expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument()
    expect(guardar).toBeDisabled()

    fireEvent.change(nombre, { target: { value: '123' } })
    expect(screen.getByText('El nombre debe incluir alguna letra')).toBeInTheDocument()

    fireEvent.change(nombre, { target: { value: 'a'.repeat(61) } })
    expect(screen.getByText('El nombre admite hasta 60 caracteres')).toBeInTheDocument()

    fireEvent.change(nombre, { target: { value: 'a'.repeat(60) } })
    expect(guardar).toBeEnabled()
  })

  it('el error 422 del nombre que manda el backend queda en su campo', async () => {
    servidor((url, method) =>
      url === '/roles/BODEGA' && method === 'PUT'
        ? respuestaJson(
            { status: 422, errors: [{ field: 'name', message: 'debe tener al menos una letra' }] },
            422,
          )
        : undefined,
    )
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rol' }))

    expect(await screen.findByText('debe tener al menos una letra')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Nombre/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('al guardar un rol da por viejo el perfil, que muestra su nombre como cargo', async () => {
    servidor((url, method) =>
      url === '/roles/BODEGA' && method === 'PUT' ? respuestaJson(ROLES[1]) : undefined,
    )
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    cliente.setQueryData(['perfil', '7'], { roleName: 'Antes' })
    montar(cliente)

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rol' }))

    await waitFor(() => expect(cliente.getQueryState(['perfil', '7'])?.isInvalidated).toBe(true))
  })

  it('crea un rol con permisos', async () => {
    servidor((url, method) =>
      url === '/roles' && method === 'POST'
        ? respuestaJson(
            {
              code: 'NUEVO',
              name: 'Rol recién creado',
              description: 'Rol nuevo',
              permissions: ['VER_OPERACION', 'GESTIONAR_FLOTA'],
            },
            201,
          )
        : undefined,
    )
    montar()
    await screen.findByText('Jefe de bodega')

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo rol' }))
    fireEvent.change(await screen.findByLabelText(/Código del rol/), { target: { value: 'nuevo' } })
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: '  Portería ' } })
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Rol nuevo' } })
    fireEvent.click(await screen.findByLabelText(/Ver mapa/))
    fireEvent.click(screen.getByLabelText(/Gestionar vehículos/))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar rol' }))

    await waitFor(() =>
      expect(llamadas.find((l) => l.method === 'POST')?.body).toEqual({
        code: 'NUEVO',
        name: 'Portería',
        description: 'Rol nuevo',
        permissions: ['GESTIONAR_FLOTA', 'VER_OPERACION'],
      }),
    )
    expect(await screen.findByText('Rol Rol recién creado creado')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('edita un rol en la ventana y al guardar la cierra', async () => {
    servidor((url, method) =>
      url === '/roles/BODEGA' && method === 'PUT' ? respuestaJson(ROLES[1]) : undefined,
    )
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    const ventana = screen.getByRole('dialog', { name: /Editar/ })
    fireEvent.change(within(ventana).getByLabelText(/Descripción/), {
      target: { value: 'Jefa de bodega' },
    })
    fireEvent.click(within(ventana).getByRole('button', { name: 'Guardar rol' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(llamadas.find((l) => l.method === 'PUT')?.body).toEqual({
      name: 'Bodega central',
      description: 'Jefa de bodega',
      permissions: ['VER_OPERACION'],
    })
    expect(screen.getByText(/guardado/)).toBeInTheDocument()
  })

  it('elimina un rol tras confirmar y cierra la ventana', async () => {
    servidor((url, method) =>
      url === '/roles/BODEGA' && method === 'DELETE'
        ? new Response(null, { status: 204 })
        : undefined,
    )
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar rol' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Eliminar' }),
    )

    expect(await screen.findByText('Rol Bodega central eliminado')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Cancelar y Escape cierran la ventana sin guardar; Escape en la confirmación no', async () => {
    servidor()
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar rol' }))
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo rol' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(llamadas.filter((l) => l.method !== 'GET')).toHaveLength(0)
  })

  it('código de rol inválido: error en línea y Guardar rol deshabilitado', async () => {
    servidor()
    montar()
    await screen.findByText('Jefe de bodega')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo rol' }))
    const codigo = await screen.findByLabelText(/Código del rol/)
    fireEvent.change(screen.getByLabelText(/^Nombre/), { target: { value: 'Rol nuevo' } })
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Rol nuevo' } })
    fireEvent.click(await screen.findByLabelText(/Ver mapa/))
    fireEvent.change(codigo, { target: { value: 'a-' } })
    expect(codigo).toHaveValue('A')
    fireEvent.blur(codigo)
    expect(screen.getByText(/Código inválido/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar rol' })).toBeDisabled()
  })

  it('borrar un rol en uso muestra el 409 del backend', async () => {
    servidor((url, method) =>
      url === '/roles/BODEGA' && method === 'DELETE'
        ? respuestaJson({ status: 409, detail: 'El rol BODEGA tiene usuarios asignados' }, 409)
        : undefined,
    )
    montar()

    fireEvent.click(await screen.findByRole('button', { name: /BODEGA/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar rol' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Eliminar' }),
    )

    expect(await screen.findByText('El rol BODEGA tiene usuarios asignados')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('sin permisos bloquea Guardar rol y dice por qué', async () => {
    servidor()
    montar()
    await screen.findByText('Jefe de bodega')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo rol' }))
    const ventana = screen.getByRole('dialog')
    fireEvent.change(within(ventana).getByLabelText(/Código del rol/), {
      target: { value: 'nuevo' },
    })
    fireEvent.change(within(ventana).getByLabelText(/^Nombre/), {
      target: { value: 'Rol nuevo' },
    })
    fireEvent.change(within(ventana).getByLabelText(/Descripción/), {
      target: { value: 'Rol nuevo' },
    })
    const guardar = within(ventana).getByRole('button', { name: 'Guardar rol' })

    expect(guardar).toBeDisabled()
    expect(within(ventana).getByText('Elige al menos un permiso para guardar')).toBeVisible()
    fireEvent.click(await within(ventana).findByLabelText(/Ver mapa/))
    expect(guardar).toBeEnabled()
    expect(within(ventana).getByText('1 permisos activos')).toBeInTheDocument()
  })
})
