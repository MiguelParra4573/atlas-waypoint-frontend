import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { useToast } from '../../../shared/ui/useToast'
import {
  borrarRol,
  crearRol,
  editarRol,
  esRolDeSistema,
  listarPermisos,
  listarRoles,
  nombreRol,
  type Permiso,
  type Rol,
} from '../acceso/accesoApi'
import '../acceso/acceso.css'
import { useErroresEnLinea, validarCodigoRol, validarNombre } from '../../../shared/validacion'
import { CampoTexto } from '../acceso/campos'
import { PaginaConfiguracion } from '../PaginaConfiguracion'

/** Selección actual: un rol existente (por código) o el borrador de uno nuevo. */
type Seleccion = { tipo: 'rol'; code: string } | { tipo: 'nuevo' } | null

const GRUPOS: Record<string, string> = {
  VER: 'Consulta',
  GESTIONAR: 'Gestión',
}

function grupoDe(code: string): string {
  return GRUPOS[code.split('_')[0] ?? ''] ?? 'Acciones operativas'
}

function agrupar(permisos: Permiso[]): [string, Permiso[]][] {
  const mapa = new Map<string, Permiso[]>()
  for (const p of permisos) mapa.set(grupoDe(p.code), [...(mapa.get(grupoDe(p.code)) ?? []), p])
  return [...mapa.entries()]
}

export function RolesPermisosPage() {
  const roles = useQuery({ queryKey: ['roles'], queryFn: listarRoles })
  const permisos = useQuery({ queryKey: ['permisos'], queryFn: listarPermisos })
  const [seleccion, setSeleccion] = useState<Seleccion>(null)

  const lista = roles.data?.items ?? []
  const actual =
    seleccion?.tipo === 'rol' ? (lista.find((r) => r.code === seleccion.code) ?? null) : null

  return (
    <PaginaConfiguracion
      subtitulo="Los roles de sistema no se eliminan."
      acciones={
        <button
          type="button"
          className="a-btn a-btn--primary"
          onClick={() => setSeleccion({ tipo: 'nuevo' })}
        >
          Nuevo rol
        </button>
      }
    >
      {roles.isError && (
        <p role="alert" className="acc__error">
          No se pudieron cargar los roles.
        </p>
      )}
      <div className="acc__roles">
        <div className="acc__tarjetas" role="group" aria-label="Roles">
          {lista.map((r) => (
            <button
              key={r.code}
              type="button"
              className="acc__tarjeta"
              aria-pressed={seleccion?.tipo === 'rol' && seleccion.code === r.code}
              onClick={() => setSeleccion({ tipo: 'rol', code: r.code })}
            >
              <span className="acc__tarjeta-cab">
                <strong>{nombreRol(r.code)}</strong>
                <span className="a-badge is-ne">
                  {esRolDeSistema(r.code) ? 'Sistema' : 'Personalizado'}
                </span>
              </span>
              <span className="acc__sub">{r.description}</span>
            </button>
          ))}
        </div>
        {seleccion === null ? (
          <p className="muted">Selecciona un rol para ver sus permisos, o crea uno nuevo.</p>
        ) : (
          <Editor
            key={seleccion.tipo === 'rol' ? seleccion.code : 'nuevo'}
            rol={actual}
            catalogo={permisos.data ?? []}
            alTerminar={(code) => setSeleccion(code ? { tipo: 'rol', code } : null)}
          />
        )}
      </div>
    </PaginaConfiguracion>
  )
}

interface EditorProps {
  /** `null` = rol nuevo. */
  rol: Rol | null
  catalogo: Permiso[]
  /** Código del rol que queda seleccionado, o `null` si se borró o canceló. */
  alTerminar: (code: string | null) => void
}

function Editor({ rol, catalogo, alTerminar }: EditorProps) {
  const { avisar } = useToast()
  const cliente = useQueryClient()
  const [code, setCode] = useState(rol?.code ?? '')
  const [descripcion, setDescripcion] = useState(rol?.description ?? '')
  const [marcados, setMarcados] = useState<Set<string>>(new Set(rol?.permissions))
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)
  const [borrando, setBorrando] = useState(false)

  const val = useErroresEnLinea(
    {
      code: rol ? null : validarCodigoRol(code),
      description: validarNombre(descripcion, 'La descripción'),
    },
    errores,
  )
  const sistema = rol !== null && esRolDeSistema(rol.code)
  const refrescar = () => cliente.invalidateQueries({ queryKey: ['roles'] })

  function alternar(permiso: string) {
    const nuevo = new Set(marcados)
    if (!nuevo.delete(permiso)) nuevo.add(permiso)
    setMarcados(nuevo)
  }

  async function guardar() {
    setGuardando(true)
    setErrores({})
    setError(null)
    const permissions = [...marcados].sort()
    try {
      if (rol) {
        await editarRol(rol.code, { description: descripcion.trim(), permissions })
        avisar(`Rol ${nombreRol(rol.code)} guardado`)
        alTerminar(rol.code)
      } else {
        const creado = await crearRol({
          code: code.trim(),
          description: descripcion.trim(),
          permissions,
        })
        avisar(`Rol ${creado.code} creado`)
        alTerminar(creado.code)
      }
      await refrescar()
    } catch (e) {
      const r = erroresDeFormulario(e)
      setErrores(r.campos)
      setError(r.general)
    } finally {
      setGuardando(false)
    }
  }

  async function borrar() {
    if (!rol) return
    setBorrando(true)
    try {
      await borrarRol(rol.code)
      avisar(`Rol ${rol.code} eliminado`)
      alTerminar(null)
      await refrescar()
    } catch (e) {
      const r = erroresDeFormulario(e)
      setError(r.general ?? Object.values(r.campos)[0] ?? 'No se pudo eliminar el rol')
      setConfirmarBorrado(false)
    } finally {
      setBorrando(false)
    }
  }

  return (
    <form
      className="a-card acc__editor"
      aria-label={rol ? `Rol ${rol.code}` : 'Nuevo rol'}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!guardando && !val.invalido) void guardar()
      }}
    >
      <CampoTexto
        etiqueta="Código del rol"
        error={val.error('code')}
        ayuda="Mayúsculas, números y _"
        value={code}
        maxLength={20}
        readOnly={rol !== null}
        onBlur={() => val.tocar('code')}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      <CampoTexto
        etiqueta="Descripción"
        error={val.error('description')}
        value={descripcion}
        maxLength={120}
        onBlur={() => val.tocar('description')}
        onChange={(e) => setDescripcion(e.target.value)}
      />
      {errores.permissions && (
        <p role="alert" className="acc__error">
          {errores.permissions}
        </p>
      )}
      {agrupar(catalogo).map(([grupo, items]) => (
        <fieldset key={grupo} className="acc__grupo">
          <legend>{grupo}</legend>
          {items.map((p) => (
            <label key={p.code} className="acc__permiso">
              <input
                type="checkbox"
                checked={marcados.has(p.code)}
                onChange={() => alternar(p.code)}
              />
              <span>
                {p.description}
                <span className="acc__sub">{p.code}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="acc__error">
          {error}
        </p>
      )}
      <div className="acc__editor-pie">
        <span className="acc__nota">{marcados.size} permisos activos</span>
        {rol && (
          <button
            type="button"
            className="a-btn a-btn--danger"
            disabled={sistema}
            title={sistema ? 'Los roles de sistema no se eliminan' : undefined}
            onClick={() => setConfirmarBorrado(true)}
          >
            Eliminar rol
          </button>
        )}
        <button type="submit" className="a-btn a-btn--primary" disabled={guardando || val.invalido}>
          {guardando ? 'Guardando…' : 'Guardar rol'}
        </button>
      </div>
      <ConfirmDialog
        abierto={confirmarBorrado}
        titulo="Eliminar rol"
        mensaje={`Se eliminará el rol ${rol?.code ?? ''}. No se puede si hay usuarios con este rol.`}
        textoConfirmar="Eliminar"
        peligro
        procesando={borrando}
        onConfirmar={() => void borrar()}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </form>
  )
}
