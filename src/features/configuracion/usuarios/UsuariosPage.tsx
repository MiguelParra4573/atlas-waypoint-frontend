import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable } from '../../../shared/ui/DataTable'
import { Input, Select } from '../../../shared/ui/Field'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginacion } from '../../../shared/ui/usePaginacion'
import { useToast } from '../../../shared/ui/useToast'
import { useValorDiferido } from '../../../shared/ui/useValorDiferido'
import { useSessionStore } from '../../auth/sessionStore'
import { CLAVE_PERFIL } from '../../perfil/clavePerfil'
import {
  consultarUsuarios,
  desactivarUsuario,
  listarRoles,
  nombreRol,
  reactivarUsuario,
  restablecerContrasena,
  type Usuario,
} from '../acceso/accesoApi'
import '../acceso/acceso.css'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { AvisoTemporal } from './AvisoTemporal'
import { columnasUsuarios, type AccionDeFila } from './columnasUsuarios'
import { SesionesModal } from './SesionesModal'
import { conTemporal, type Temporal } from './temporal'
import { UsuarioPanel } from './UsuarioPanel'
import './usuarios.css'

type Filtro = 'todos' | 'activos' | 'inactivos'

interface Confirmacion {
  accion: Exclude<AccionDeFila, 'editar' | 'sesiones'>
  usuario: Usuario
}

/** Lo que se le pregunta a quien administra antes de cada acción. */
const CONFIRMACIONES = {
  desactivar: {
    titulo: 'Desactivar usuario',
    mensaje: (u: Usuario) => `${u.fullName} (${u.email}) ya no podrá iniciar sesión.`,
    texto: 'Desactivar',
    icono: 'darDeBaja',
    peligro: true,
  },
  reactivar: {
    titulo: 'Reactivar usuario',
    mensaje: (u: Usuario) =>
      `${u.fullName} podrá iniciar sesión de nuevo con una contraseña temporal nueva.`,
    texto: 'Reactivar',
    icono: 'reintentar',
    peligro: false,
  },
  restablecer: {
    titulo: 'Restablecer contraseña',
    mensaje: (u: Usuario) =>
      `La contraseña actual de ${u.fullName} (${u.email}) dejará de servir, se cerrarán sus sesiones y recibirás una temporal para entregarle.`,
    texto: 'Restablecer',
    icono: 'contrasena',
    peligro: false,
  },
} as const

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

  /** `undefined`: cerrado; `null`: alta; con un usuario, edición. */
  const [editando, setEditando] = useState<Usuario | null | undefined>(undefined)
  const [viendoSesiones, setViendoSesiones] = useState<Usuario | null>(null)
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const [procesando, setProcesando] = useState(false)
  // Las contraseñas temporales viven solo en este estado: se pierden al cerrar su aviso o la
  // pantalla.
  const [temporales, setTemporales] = useState<Temporal[]>([])

  const lista = usuarios.data?.items ?? []
  const catalogo = roles.data?.items ?? []
  const codigosRol = catalogo.map((r) => r.code)
  const nombreDe = (code: string) => nombreRol(catalogo, code)

  const refrescar = () => cliente.invalidateQueries({ queryKey: ['usuarios'] })

  async function confirmar() {
    if (!confirmacion) return
    const { accion, usuario } = confirmacion
    setProcesando(true)
    try {
      if (accion === 'restablecer') {
        const r = await restablecerContrasena(usuario.id)
        setTemporales((avisos) => conTemporal(avisos, r))
        avisar(`Contraseña de ${usuario.fullName} restablecida`)
      } else if (accion === 'desactivar') {
        await desactivarUsuario(usuario.id)
        avisar(`${usuario.fullName} desactivado`)
      } else {
        const r = await reactivarUsuario(usuario.id)
        setTemporales((avisos) => conTemporal(avisos, r))
        avisar(`${usuario.fullName} reactivado`)
      }
      // Sin esperar la lista: la confirmación no debe quedar retenida por ella.
      void refrescar()
    } catch (e) {
      avisar(mensaje(e), 'error')
    } finally {
      setProcesando(false)
      setConfirmacion(null)
    }
  }

  function alElegir(accion: AccionDeFila, usuario: Usuario) {
    if (accion === 'editar') setEditando(usuario)
    else if (accion === 'sesiones') setViendoSesiones(usuario)
    else setConfirmacion({ accion, usuario })
  }

  const columnas = columnasUsuarios({ nombreDe, yoId, onAccion: alElegir })
  const pregunta = confirmacion && CONFIRMACIONES[confirmacion.accion]

  return (
    <PaginaConfiguracion
      subtitulo={`${usuarios.data?.total ?? 0} usuarios`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Crear usuario
        </Boton>
      }
    >
      {temporales.map((t) => (
        <AvisoTemporal
          // Una clave nueva del mismo usuario es otro aviso: se monta de nuevo y toma el foco.
          key={t.clave}
          temporal={t}
          onCerrar={() =>
            setTemporales((avisos) => avisos.filter((a) => a.usuarioId !== t.usuarioId))
          }
        />
      ))}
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

      {editando !== undefined && (
        <UsuarioPanel
          key={editando?.id ?? 'nuevo'}
          usuario={editando}
          roles={catalogo}
          esPropio={editando !== null && editando.id === yoId}
          onCerrar={() => setEditando(undefined)}
          onCreado={(r) => {
            setEditando(undefined)
            setTemporales((avisos) => conTemporal(avisos, r))
            avisar(`Usuario ${r.user.email} creado`)
            void refrescar()
          }}
          onEditado={(u) => {
            setEditando(undefined)
            avisar(`Usuario ${u.email} actualizado`)
            if (u.id === yoId) void cliente.invalidateQueries({ queryKey: CLAVE_PERFIL })
            void refrescar()
          }}
        />
      )}

      {viendoSesiones && (
        <SesionesModal
          usuario={viendoSesiones}
          esPropio={viendoSesiones.id === yoId}
          onCerrar={() => setViendoSesiones(null)}
        />
      )}
      <ConfirmDialog
        abierto={confirmacion !== null}
        titulo={pregunta?.titulo ?? ''}
        mensaje={confirmacion && pregunta?.mensaje(confirmacion.usuario)}
        textoConfirmar={pregunta?.texto}
        iconoConfirmar={pregunta?.icono ?? 'confirmar'}
        peligro={pregunta?.peligro ?? false}
        procesando={procesando}
        bloqueado
        onConfirmar={() => void confirmar()}
        onCancelar={() => setConfirmacion(null)}
      />
    </PaginaConfiguracion>
  )
}

function mensaje(e: unknown): string {
  return esApiError(e) || e instanceof Error
    ? e.message
    : 'No pudimos completar la acción. Inténtalo de nuevo.'
}
