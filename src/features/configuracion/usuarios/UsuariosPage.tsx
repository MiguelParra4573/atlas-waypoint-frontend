import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { FilterChips } from '../../../shared/ui/FilterChips'
import {
  filtrarCorreo,
  filtrarNombrePersona,
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarCorreo,
  validarNombrePersona,
} from '../../../shared/validacion'
import { FormModal } from '../../../shared/ui/FormModal'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginacion } from '../../../shared/ui/usePaginacion'
import { useToast } from '../../../shared/ui/useToast'
import { useValorDiferido } from '../../../shared/ui/useValorDiferido'
import { useSessionStore } from '../../auth/sessionStore'
import {
  cambiarRolUsuario,
  crearUsuario,
  desactivarUsuario,
  listarRoles,
  consultarUsuarios,
  nombreRol,
  reactivarUsuario,
  type Usuario,
  type UsuarioConTemporal,
} from '../acceso/accesoApi'
import '../acceso/acceso.css'
import { CampoSelect } from '../acceso/campos'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { Boton } from '../../../shared/ui/Boton'

type Filtro = 'todos' | 'activos' | 'inactivos'

interface Temporal {
  email: string
  clave: string
}

interface Confirmacion {
  accion: 'desactivar' | 'reactivar'
  usuario: Usuario
}

const FORM_VACIO = { fullName: '', email: '', role: '' }

export function UsuariosPage() {
  const { avisar } = useToast()
  const cliente = useQueryClient()
  const yoId = useSessionStore((s) => s.user?.id)
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [rolFiltro, setRolFiltro] = useState('')
  const q = useValorDiferido(busqueda.trim())
  const paginacion = usePaginacion(JSON.stringify([rolFiltro, filtro, q]))
  const consulta = {
    ...(rolFiltro && { role: rolFiltro }),
    ...(filtro !== 'todos' && { active: filtro === 'activos' }),
    q,
    page: paginacion.pagina,
    size: paginacion.tamano,
  }
  const usuarios = useQuery({
    queryKey: ['usuarios', consulta],
    queryFn: () => consultarUsuarios(consulta),
    placeholderData: keepPreviousData,
  })
  const roles = useQuery({ queryKey: ['roles'], queryFn: listarRoles })
  const pagina = paginacion.limitar(usuarios.isFetching ? undefined : usuarios.data?.total)

  const [panel, setPanel] = useState(false)
  const [form, setForm] = useState(FORM_VACIO)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const [procesando, setProcesando] = useState(false)
  // La contraseña temporal vive solo en este estado: se pierde al cerrar el aviso o la pantalla.
  const [temporal, setTemporal] = useState<Temporal | null>(null)

  const lista = usuarios.data?.items ?? []
  const catalogo = roles.data?.items ?? []
  const codigosRol = catalogo.map((r) => r.code)
  const nombreDe = (code: string) => nombreRol(catalogo, code)
  const val = useErroresEnLinea(
    {
      fullName: validarNombrePersona(form.fullName),
      email: validarCorreo(form.email),
      role: form.role === '' ? 'Elige un rol' : null,
    },
    errores,
  )

  const refrescar = () => cliente.invalidateQueries({ queryKey: ['usuarios'] })

  function mostrarTemporal(r: UsuarioConTemporal) {
    if (r.temporaryPassword) setTemporal({ email: r.user.email, clave: r.temporaryPassword })
  }

  function abrirPanel() {
    setForm({ ...FORM_VACIO, role: codigosRol[0] ?? '' })
    setErrores({})
    setErrorGeneral(null)
    setPanel(true)
  }

  async function crear() {
    setGuardando(true)
    setErrores({})
    setErrorGeneral(null)
    try {
      const r = await crearUsuario({
        email: form.email.trim(),
        fullName: form.fullName.trim(),
        role: form.role,
      })
      setPanel(false)
      mostrarTemporal(r)
      avisar(`Usuario ${r.user.email} creado`)
      await refrescar()
    } catch (e) {
      const { campos, general } = erroresDeFormulario(e)
      setErrores(campos)
      setErrorGeneral(general)
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarRol(u: Usuario, role: string) {
    try {
      await cambiarRolUsuario(u.id, role)
      avisar(`Rol de ${u.fullName} cambiado a ${nombreDe(role)}`)
    } catch (e) {
      avisar(mensaje(e), 'error')
    }
    await refrescar()
  }

  async function confirmar() {
    if (!confirmacion) return
    const { accion, usuario } = confirmacion
    setProcesando(true)
    try {
      if (accion === 'desactivar') {
        await desactivarUsuario(usuario.id)
        avisar(`${usuario.fullName} desactivado`)
      } else {
        mostrarTemporal(await reactivarUsuario(usuario.id))
        avisar(`${usuario.fullName} reactivado`)
      }
      await refrescar()
    } catch (e) {
      avisar(mensaje(e), 'error')
    } finally {
      setProcesando(false)
      setConfirmacion(null)
    }
  }

  async function copiar() {
    if (!temporal) return
    try {
      await navigator.clipboard.writeText(temporal.clave)
      avisar('Contraseña copiada')
    } catch {
      avisar('No se pudo copiar; selecciónala y cópiala a mano', 'error')
    }
  }

  const columnas = columnasUsuarios({
    codigosRol,
    nombreDe,
    yoId,
    alCambiarRol: (u, role) => void cambiarRol(u, role),
    alPedirConfirmacion: setConfirmacion,
  })

  return (
    <PaginaConfiguracion
      subtitulo={`${usuarios.data?.total ?? 0} usuarios`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={abrirPanel}>
          Crear usuario
        </Boton>
      }
    >
      {temporal && (
        <section className="acc__temporal" role="status" aria-label="Contraseña temporal">
          <strong>Contraseña temporal de {temporal.email}</strong>
          <div>
            <code className="acc__temporal-clave">{temporal.clave}</code>
          </div>
          <p>
            Cópiala ahora y entrégala al usuario: no se vuelve a mostrar. Con ella inicia sesión.
          </p>
          <div className="acc__temporal-acciones">
            <Boton icono="copiar" variante="primaria" onClick={() => void copiar()}>
              Copiar
            </Boton>
            <Boton icono="cancelar" onClick={() => setTemporal(null)}>
              Cerrar aviso
            </Boton>
          </div>
        </section>
      )}
      <div className="acc__barra">
        <div className="acc__buscar a-search">
          <Input
            type="search"
            aria-label="Buscar nombre o correo"
            placeholder="Buscar nombre o correo"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <FilterChips<Filtro>
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos' },
            { valor: 'activos', etiqueta: 'Activos' },
            { valor: 'inactivos', etiqueta: 'Inactivos' },
          ]}
        />
        <Select
          aria-label="Filtrar por rol"
          value={rolFiltro}
          onChange={(e) => setRolFiltro(e.target.value)}
        >
          <option value="">Todos los roles</option>
          {codigosRol.map((c) => (
            <option key={c} value={c}>
              {nombreDe(c)}
            </option>
          ))}
        </Select>
      </div>
      {usuarios.isError ? (
        <p role="alert" className="acc__error">
          No se pudieron cargar los usuarios: {mensaje(usuarios.error)}
        </p>
      ) : (
        <DataTable
          etiqueta="Usuarios"
          columnas={columnas}
          filas={lista}
          clave={(u) => u.id}
          cargando={usuarios.isPending}
        />
      )}
      <Paginador
        pagina={pagina}
        total={usuarios.isError ? 0 : (usuarios.data?.total ?? 0)}
        onCambio={paginacion.irA}
      />

      <FormModal
        abierto={panel}
        seccion="Acceso · Usuarios"
        titulo="Crear usuario"
        textoGuardar="Crear usuario"
        iconoGuardar="crear"
        nota="El sistema genera una contraseña temporal"
        guardando={guardando}
        guardarDeshabilitado={val.invalido}
        error={errorGeneral}
        onCerrar={() => setPanel(false)}
        onGuardar={() => void crear()}
      >
        <Field
          etiqueta="Nombre completo"
          requerido
          error={val.error('fullName')}
          contador={{ valor: form.fullName, maximo: LARGO_MAXIMO.nombre }}
        >
          {(p) => (
            <InputFiltrado
              {...p}
              value={form.fullName}
              filtrar={filtrarNombrePersona}
              onValor={(fullName) => setForm((f) => ({ ...f, fullName }))}
              respetarComposicion
              maxLength={LARGO_MAXIMO.nombre}
              autoComplete="off"
              onBlur={() => val.tocar('fullName')}
            />
          )}
        </Field>
        <Field
          etiqueta="Correo"
          requerido
          error={val.error('email')}
          contador={{ valor: form.email, maximo: LARGO_MAXIMO.correo }}
        >
          {(p) => (
            <InputFiltrado
              {...p}
              type="email"
              value={form.email}
              filtrar={filtrarCorreo}
              onValor={(email) => setForm((f) => ({ ...f, email }))}
              maxLength={LARGO_MAXIMO.correo}
              placeholder="nombre@dominio.com"
              autoComplete="off"
              onBlur={() => val.tocar('email')}
            />
          )}
        </Field>
        <CampoSelect
          etiqueta="Rol"
          ancho="medio"
          error={val.error('role')}
          value={form.role}
          onBlur={() => val.tocar('role')}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        >
          {codigosRol.map((c) => (
            <option key={c} value={c}>
              {nombreDe(c)}
            </option>
          ))}
        </CampoSelect>
      </FormModal>

      <ConfirmDialog
        abierto={confirmacion !== null}
        titulo={confirmacion?.accion === 'desactivar' ? 'Desactivar usuario' : 'Reactivar usuario'}
        mensaje={
          confirmacion?.accion === 'desactivar'
            ? `${confirmacion.usuario.fullName} (${confirmacion.usuario.email}) ya no podrá iniciar sesión.`
            : `${confirmacion?.usuario.fullName ?? ''} podrá iniciar sesión de nuevo con una contraseña temporal nueva.`
        }
        textoConfirmar={confirmacion?.accion === 'desactivar' ? 'Desactivar' : 'Reactivar'}
        iconoConfirmar={confirmacion?.accion === 'desactivar' ? 'darDeBaja' : 'reintentar'}
        peligro={confirmacion?.accion === 'desactivar'}
        procesando={procesando}
        onConfirmar={() => void confirmar()}
        onCancelar={() => setConfirmacion(null)}
      />
    </PaginaConfiguracion>
  )
}

interface ContextoColumnas {
  codigosRol: string[]
  nombreDe: (code: string) => string
  yoId: string | undefined
  alCambiarRol: (u: Usuario, role: string) => void
  alPedirConfirmacion: (c: Confirmacion) => void
}

function columnasUsuarios({
  codigosRol,
  nombreDe,
  yoId,
  alCambiarRol,
  alPedirConfirmacion,
}: ContextoColumnas): Columna<Usuario>[] {
  return [
    {
      id: 'usuario',
      encabezado: 'Usuario',
      celda: (u) => (
        <>
          {u.fullName}
          <span className="acc__sub">{u.email}</span>
        </>
      ),
    },
    {
      id: 'rol',
      encabezado: 'Rol',
      celda: (u) => {
        const opciones = codigosRol.includes(u.role) ? codigosRol : [u.role, ...codigosRol]
        return (
          <Select
            aria-label={`Rol de ${u.email}`}
            value={u.role}
            disabled={u.id === yoId || !u.active}
            title={u.id === yoId ? 'No puedes cambiar tu propio rol' : undefined}
            onChange={(e) => alCambiarRol(u, e.target.value)}
          >
            {opciones.map((c) => (
              <option key={c} value={c}>
                {nombreDe(c)}
              </option>
            ))}
          </Select>
        )
      },
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (u) => (
        <span className={`a-badge ${u.active ? 'is-ok' : 'is-ne'}`}>
          {u.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (u) => (
        <div className="acc__fila-acciones cfgacciones">
          {u.active ? (
            <Boton
              icono="darDeBaja"
              tamano="sm"
              disabled={u.id === yoId}
              title={u.id === yoId ? 'No puedes desactivarte a ti mismo' : undefined}
              aria-label={`Desactivar ${u.email}`}
              onClick={() => alPedirConfirmacion({ accion: 'desactivar', usuario: u })}
            >
              Desactivar
            </Boton>
          ) : (
            <Boton
              icono="reintentar"
              tamano="sm"
              aria-label={`Reactivar ${u.email}`}
              onClick={() => alPedirConfirmacion({ accion: 'reactivar', usuario: u })}
            >
              Reactivar
            </Boton>
          )}
        </div>
      ),
    },
  ]
}

function mensaje(e: unknown): string {
  return esApiError(e) || e instanceof Error
    ? e.message
    : 'No pudimos completar la acción. Inténtalo de nuevo.'
}
