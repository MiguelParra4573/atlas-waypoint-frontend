import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable } from '../../../shared/ui/DataTable'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useListaPaginada } from '../../../shared/ui/usePaginaDeFiltros'
import { Paginador } from '../../../shared/ui/Paginador'
import { useToast } from '../../../shared/ui/useToast'
import { useSessionStore } from '../../auth/sessionStore'
import { CLAVE_PERFIL } from '../../perfil/clavePerfil'
import {
  CLAVE_USUARIOS,
  desactivarUsuario,
  listarRoles,
  listarUsuarios,
  nombreRol,
  reactivarUsuario,
  restablecerContrasena,
  type Usuario,
} from '../acceso/accesoApi'
import '../acceso/acceso.css'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { AvisoTemporal } from './AvisoTemporal'
import { columnasUsuarios, type AccionDeFila } from './columnasUsuarios'
import { filtrarUsuarios, filtrosDeUsuarios } from './filtrosUsuarios'
import { SesionesModal } from './SesionesModal'
import { conTemporal, type Temporal } from './temporal'
import { UsuarioPanel } from './UsuarioPanel'
import './usuarios.css'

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
  const usuarios = useQuery({
    queryKey: CLAVE_USUARIOS,
    queryFn: ({ signal }) => listarUsuarios({ signal }),
  })
  const roles = useQuery({ queryKey: ['roles'], queryFn: listarRoles })
  const catalogo = roles.data?.items ?? []
  const vista = useFiltros(filtrosDeUsuarios(catalogo))
  const filtrados = filtrarUsuarios(usuarios.data ?? [], vista.valores)
  const pag = useListaPaginada(vista, usuarios.data && filtrados)

  /** `undefined`: cerrado; `null`: alta; con un usuario, edición. */
  const [editando, setEditando] = useState<Usuario | null | undefined>(undefined)
  const [viendoSesiones, setViendoSesiones] = useState<Usuario | null>(null)
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)
  const [procesando, setProcesando] = useState(false)
  // Las contraseñas temporales viven solo en este estado: se pierden al cerrar su aviso o la
  // pantalla.
  const [temporales, setTemporales] = useState<Temporal[]>([])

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
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar usuarios"
        resultados={usuarios.data ? filtrados.length : undefined}
        unidad={['usuario', 'usuarios']}
      />
      {usuarios.isError ? (
        <p role="alert" className="acc__error">
          No se pudieron cargar los usuarios: {mensaje(usuarios.error)}
        </p>
      ) : usuarios.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún usuario coincide con los filtros"
        >
          <p className="a-h2">Todavía no hay usuarios</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Usuarios"
          columnas={columnas}
          filas={pag.visibles}
          clave={(u) => u.id}
          cargando={usuarios.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={usuarios.isError ? 0 : pag.total} onCambio={pag.irA} />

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
            avisar(
              r.temporaryPassword
                ? `Usuario ${r.user.email} creado`
                : `Usuario creado. Enviamos a ${r.user.email} un enlace para crear su contraseña`,
            )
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
