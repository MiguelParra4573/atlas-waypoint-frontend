import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Field } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { FormModal } from '../../../shared/ui/FormModal'
import { useToast } from '../../../shared/ui/useToast'
import {
  borrarRol,
  crearRol,
  editarRol,
  esRolDeSistema,
  listarPermisos,
  listarRoles,
  type Permiso,
  type Rol,
} from '../acceso/accesoApi'
import { CLAVE_PERFIL } from '../../perfil/clavePerfil'
import '../acceso/acceso.css'
import {
  filtrarCodigo,
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarCodigoRol,
  validarNombre,
  validarNombreRol,
} from '../../../shared/validacion'
import { CampoTexto } from '../acceso/campos'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { Boton } from '../../../shared/ui/Boton'

/** Ventana abierta: un rol existente (por código) o el borrador de uno nuevo. */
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
        <Boton icono="crear" variante="primaria" onClick={() => setSeleccion({ tipo: 'nuevo' })}>
          Nuevo rol
        </Boton>
      }
    >
      {roles.isError && (
        <p role="alert" className="acc__error">
          No se pudieron cargar los roles.
        </p>
      )}
      <div className="acc__tarjetas" role="group" aria-label="Roles">
        {lista.map((r) => (
          <button
            key={r.code}
            type="button"
            className="acc__tarjeta"
            aria-haspopup="dialog"
            onClick={() => setSeleccion({ tipo: 'rol', code: r.code })}
          >
            <span className="acc__tarjeta-cab">
              <strong>{r.name}</strong>
              <span className="a-badge is-ne">
                {esRolDeSistema(r.code) ? 'Sistema' : 'Personalizado'}
              </span>
            </span>
            <span className="acc__sub mono">{r.code}</span>
            <span className="acc__sub">{r.description}</span>
          </button>
        ))}
      </div>
      {(seleccion?.tipo === 'nuevo' || actual) && (
        <Editor
          key={actual?.code ?? 'nuevo'}
          rol={actual}
          catalogo={permisos.data ?? []}
          alCerrar={() => setSeleccion(null)}
        />
      )}
    </PaginaConfiguracion>
  )
}

interface EditorProps {
  /** `null` = rol nuevo. */
  rol: Rol | null
  catalogo: Permiso[]
  alCerrar: () => void
}

function Editor({ rol, catalogo, alCerrar }: EditorProps) {
  const { avisar } = useToast()
  const cliente = useQueryClient()
  const [code, setCode] = useState(rol?.code ?? '')
  const [nombre, setNombre] = useState(rol?.name ?? '')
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
      name: validarNombreRol(nombre),
      description: validarNombre(descripcion, 'La descripción'),
      permissions: marcados.size === 0 ? 'Elige al menos un permiso para guardar' : null,
    },
    errores,
  )
  const sistema = rol !== null && esRolDeSistema(rol.code)
  // El rol editado puede ser el propio: el menú de usuario muestra su nombre como cargo.
  const refrescar = () =>
    Promise.all([
      cliente.invalidateQueries({ queryKey: ['roles'] }),
      cliente.invalidateQueries({ queryKey: CLAVE_PERFIL }),
    ])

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
        const guardado = await editarRol(rol.code, {
          name: nombre.trim(),
          description: descripcion.trim(),
          permissions,
        })
        avisar(`Rol ${guardado.name} guardado`)
        alCerrar()
      } else {
        const creado = await crearRol({
          code: code.trim(),
          name: nombre.trim(),
          description: descripcion.trim(),
          permissions,
        })
        avisar(`Rol ${creado.name} creado`)
        alCerrar()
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
      avisar(`Rol ${rol.name} eliminado`)
      alCerrar()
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
    <>
      <FormModal
        abierto
        seccion="Acceso · Roles y permisos"
        titulo={rol ? `Editar ${rol.name}` : 'Nuevo rol'}
        textoGuardar="Guardar rol"
        iconoGuardar="guardar"
        nota={
          // El motivo del bloqueo va junto al botón apagado, sin desplazar la lista de permisos.
          <span role="status">
            {marcados.size === 0
              ? 'Elige al menos un permiso para guardar'
              : `${marcados.size} permisos activos`}
          </span>
        }
        acciones={
          rol && (
            <Boton
              icono="eliminar"
              variante="peligro"
              disabled={sistema}
              title={sistema ? 'Los roles de sistema no se eliminan' : undefined}
              onClick={() => setConfirmarBorrado(true)}
            >
              Eliminar rol
            </Boton>
          )
        }
        guardando={guardando}
        guardarDeshabilitado={val.invalido}
        error={error}
        onCerrar={alCerrar}
        onGuardar={() => void guardar()}
      >
        <Field
          etiqueta="Código del rol"
          requerido
          ancho="medio"
          error={val.error('code')}
          ayuda="Mayúsculas, números y _"
        >
          {(p) => (
            <InputFiltrado
              {...p}
              value={code}
              filtrar={filtrarCodigo}
              onValor={setCode}
              readOnly={rol !== null}
              placeholder="JEFE_BODEGA"
              autoComplete="off"
              onBlur={() => val.tocar('code')}
            />
          )}
        </Field>
        <CampoTexto
          etiqueta="Nombre"
          error={val.error('name')}
          value={nombre}
          maxLength={LARGO_MAXIMO.nombreRol}
          contador={{ valor: nombre, maximo: LARGO_MAXIMO.nombreRol }}
          placeholder="Jefe de bodega"
          autoComplete="off"
          onBlur={() => val.tocar('name')}
          onChange={(e) => setNombre(e.target.value)}
        />
        <CampoTexto
          etiqueta="Descripción"
          error={val.error('description')}
          value={descripcion}
          maxLength={LARGO_MAXIMO.nombre}
          contador={{ valor: descripcion, maximo: LARGO_MAXIMO.nombre }}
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
      </FormModal>
      <ConfirmDialog
        abierto={confirmarBorrado}
        titulo="Eliminar rol"
        mensaje={`Se eliminará el rol ${rol?.name ?? ''}. No se puede si hay usuarios con este rol.`}
        textoConfirmar="Eliminar"
        iconoConfirmar="eliminar"
        peligro
        procesando={borrando}
        onConfirmar={() => void borrar()}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </>
  )
}
