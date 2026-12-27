import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
}
const LUIS = {
  ...ANA,
  id: 'u2',
  email: 'luis@atlas.demo',
  fullName: 'Luis Paz',
  role: 'DESPACHADOR',
}
const OLGA = { ...ANA, id: 'u3', email: 'olga@atlas.demo', fullName: 'Olga Ruiz', active: false }
const ROLES = [
  ['ADMIN', 'Administrador'],
  ['DESPACHADOR', 'Despachador'],
  ['SUPERVISOR', 'Supervisor'],
].map(([code, name]) => ({ code, name, description: code, permissions: [] }))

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
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastProvider>
        <SeccionContext
          value={{ etiqueta: 'Usuarios', grupo: 'Acceso', permiso: 'GESTIONAR_USUARIOS' }}
        >
          <UsuariosPage />
        </SeccionContext>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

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
    const filtro = within(screen.getByLabelText('Filtrar por rol'))
    expect(await filtro.findByRole('option', opcion)).toHaveValue('JEFE_BODEGA')
    const fila = within(screen.getByLabelText('Rol de luis@atlas.demo'))
    expect(fila.getByRole('option', opcion)).toHaveValue('JEFE_BODEGA')
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    expect(within(screen.getByRole('dialog')).getByRole('option', opcion)).toHaveValue(
      'JEFE_BODEGA',
    )
  })

  it('lista usuarios con rol en español y filtra por estado y búsqueda', async () => {
    servidor()
    montar()

    expect(await screen.findByText('Luis Paz')).toBeInTheDocument()
    expect(screen.getByLabelText('Rol de luis@atlas.demo')).toHaveValue('DESPACHADOR')
    expect(
      within(screen.getByLabelText('Rol de luis@atlas.demo')).getByText('Despachador'),
    ).toBeInTheDocument()

    const ultima = () => llamadas.filter((l) => l.url.startsWith('/users?')).at(-1)?.url ?? ''
    expect(ultima()).toContain('page=0&size=10')

    fireEvent.click(screen.getByRole('button', { name: /Inactivos/ }))
    await waitFor(() => expect(ultima()).toContain('active=false'))

    fireEvent.change(screen.getByLabelText('Filtrar por rol'), { target: { value: 'SUPERVISOR' } })
    await waitFor(() => expect(ultima()).toContain('role=SUPERVISOR'))

    fireEvent.click(screen.getByRole('button', { name: /Todos/ }))
    fireEvent.change(screen.getByLabelText('Buscar nombre o correo'), { target: { value: 'luis' } })
    await waitFor(() => expect(ultima()).toContain('q=luis'))
    expect(ultima()).not.toContain('active=')
  })

  it('crear usuario muestra la temporal una vez y desaparece al cerrar', async () => {
    servidor((url, method) =>
      url === '/users' && method === 'POST'
        ? respuestaJson(
            {
              user: { ...LUIS, id: 'u9', email: 'nuevo@atlas.demo' },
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
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear usuario' }),
    )

    const aviso = await screen.findByRole('status', { name: 'Contraseña temporal' })
    expect(within(aviso).getByText('Tmp-1234')).toBeInTheDocument()
    expect(within(aviso).getByText(/no se vuelve a mostrar/)).toBeInTheDocument()
    expect(llamadas.find((l) => l.method === 'POST')?.body).toEqual({
      email: 'nuevo@atlas.demo',
      fullName: 'Nuevo Uno',
      role: 'ADMIN',
    })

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
    fireEvent.change(correo, { target: { value: 'nuevo@atlas' } })
    fireEvent.blur(correo)
    expect(screen.getByText(/Correo inválido/)).toBeInTheDocument()
    const crear = within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear usuario' })
    expect(crear).toBeDisabled()
    fireEvent.change(correo, { target: { value: 'nuevo@atlas.demo' } })
    expect(crear).toBeEnabled()
  })

  it('cambia el rol de un usuario', async () => {
    servidor((url, method) =>
      url === '/users/u2/role' && method === 'PUT'
        ? respuestaJson({ ...LUIS, role: 'SUPERVISOR' })
        : undefined,
    )
    montar()
    await screen.findByText('Luis Paz')

    fireEvent.change(screen.getByLabelText('Rol de luis@atlas.demo'), {
      target: { value: 'SUPERVISOR' },
    })

    await waitFor(() =>
      expect(llamadas.find((l) => l.url === '/users/u2/role')?.body).toEqual({
        role: 'SUPERVISOR',
      }),
    )
  })

  it('desactiva con confirmación y no deja desactivarse a sí mismo', async () => {
    servidor((url, method) =>
      url === '/users/u2/deactivate' && method === 'POST'
        ? respuestaJson({ ...LUIS, active: false })
        : undefined,
    )
    montar()
    await screen.findByText('Luis Paz')

    expect(screen.getByRole('button', { name: 'Desactivar ana@atlas.demo' })).toBeDisabled()
    expect(screen.getByLabelText('Rol de ana@atlas.demo')).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar luis@atlas.demo' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Desactivar' }),
    )

    await waitFor(() =>
      expect(llamadas.some((l) => l.url === '/users/u2/deactivate' && l.method === 'POST')).toBe(
        true,
      ),
    )
  })

  it('reactivar muestra la temporal nueva', async () => {
    servidor((url, method) =>
      url.startsWith('/users/u3/reactivate') && method === 'POST'
        ? respuestaJson({ user: { ...OLGA, active: true }, temporaryPassword: 'Otra-9' })
        : undefined,
    )
    montar()
    await screen.findByText('Olga Ruiz')

    fireEvent.click(screen.getByRole('button', { name: 'Reactivar olga@atlas.demo' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )

    expect(await screen.findByText('Otra-9')).toBeInTheDocument()
  })

  it('el nombre solo admite letras y el correo no admite espacios', async () => {
    servidor()
    montar()
    await screen.findByLabelText('Rol de luis@atlas.demo')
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
