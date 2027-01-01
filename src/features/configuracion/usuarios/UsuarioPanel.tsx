import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Field } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import {
  filtrarCedula,
  filtrarCelular,
  filtrarCorreo,
  filtrarNombrePersona,
  LARGO_MAXIMO,
  normalizarCedula,
  normalizarCelular,
  useErroresEnLinea,
  validarCedula,
  validarCelular,
  validarCorreo,
  validarNombrePersona,
} from '../../../shared/validacion'
import {
  consultarUsuario,
  crearUsuario,
  editarUsuario,
  nombreRol,
  type DatosUsuario,
  type Rol,
  type Usuario,
  type UsuarioConTemporal,
  type UsuarioDetalle,
} from '../acceso/accesoApi'
import { CampoSelect } from '../acceso/campos'

interface Props {
  /** `null` da de alta; con un usuario, lo edita. */
  usuario: Usuario | null
  roles: Rol[]
  /** Es quien tiene la sesión: no puede cambiar su propio rol. */
  esPropio: boolean
  onCerrar: () => void
  onCreado: (r: UsuarioConTemporal) => void
  onEditado: (u: UsuarioDetalle) => void
}

interface Formulario {
  fullName: string
  email: string
  phone: string
  jobTitle: string
  document: string
  role: string
}

const VACIO: Formulario = {
  fullName: '',
  email: '',
  phone: '',
  jobTitle: '',
  document: '',
  role: '',
}

const aFormulario = (u: UsuarioDetalle): Formulario => ({
  fullName: u.fullName,
  email: u.email,
  phone: u.phone ?? '',
  jobTitle: u.jobTitle ?? '',
  document: u.document ?? '',
  role: u.role,
})

const opcional = (valor: string, normalizar: (v: string) => string) =>
  valor.trim() === '' ? null : normalizar(valor.trim())

function aDatos(f: Formulario, role: string): DatosUsuario {
  return {
    email: f.email.trim(),
    fullName: f.fullName.trim(),
    role,
    phone: opcional(f.phone, normalizarCelular),
    jobTitle: opcional(f.jobTitle, (v) => v),
    document: opcional(f.document, normalizarCedula),
  }
}

/** Ventana de alta y edición de un usuario. */
export function UsuarioPanel({ usuario, roles, esPropio, onCerrar, onCreado, onEditado }: Props) {
  // Al editar, el formulario no existe hasta tener el detalle: el guardado reemplaza todos los
  // datos y enviar la cédula vacía por no haberla cargado la borraría.
  const detalle = useQuery({
    queryKey: ['usuario-detalle', usuario?.id],
    queryFn: () => consultarUsuario(usuario?.id ?? ''),
    enabled: usuario !== null,
    gcTime: 0,
  })
  const [carga, setCarga] = useState<{ rolAnterior: string; form: Formulario } | null>(
    usuario ? null : { rolAnterior: '', form: VACIO },
  )
  if (carga === null && detalle.data) {
    setCarga({ rolAnterior: detalle.data.role, form: aFormulario(detalle.data) })
  }
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })
  const [guardando, setGuardando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  const form = carga?.form ?? VACIO
  const codigos = roles.map((r) => r.code)
  // Al crear no se propone ninguno: el primero del catálogo es Administrador y se colaba sin querer.
  const role = form.role
  const opciones = role === '' || codigos.includes(role) ? codigos : [role, ...codigos]

  const locales: Record<string, string | null> =
    carga === null
      ? {}
      : {
          fullName: validarNombrePersona(form.fullName),
          email: validarCorreo(form.email),
          phone: form.phone.trim() === '' ? null : validarCelular(form.phone),
          document: form.document.trim() === '' ? null : validarCedula(form.document),
          role: role === '' ? 'Elige un rol' : null,
        }
  const v = useErroresEnLinea(locales, errores.campos)
  // Un dato guardado que ya no valida se señala al cargar: si no, Guardar quedaría deshabilitado
  // sin que se vea por qué.
  const [revisado, setRevisado] = useState(false)
  if (usuario && carga && !revisado) {
    setRevisado(true)
    for (const [campo, error] of Object.entries(locales)) if (error) v.tocar(campo)
  }

  // Tras un guardado fallido el foco va al primer campo señalado o, si no hay, al mensaje.
  const nombre = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (errores.general === null && Object.keys(errores.campos).length === 0) return
    const ventana = nombre.current?.form
    const destino =
      ventana?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)') ??
      ventana?.querySelector<HTMLElement>('.modal__error')
    destino?.focus()
  }, [errores])

  const cambiar = (campo: keyof Formulario) => (valor: string) =>
    setCarga((c) => c && { ...c, form: { ...c.form, [campo]: valor } })

  async function enviar() {
    setConfirmando(false)
    setGuardando(true)
    setErrores({ campos: {}, general: null })
    try {
      const datos = aDatos(form, role)
      // Sin `useMutation`: la respuesta del alta trae la contraseña y no debe quedar en caché.
      if (usuario) onEditado(await editarUsuario(usuario.id, datos))
      else onCreado(await crearUsuario(datos))
    } catch (e) {
      setErrores(erroresDeFormulario(e))
      setGuardando(false)
    }
  }

  function guardar() {
    if (usuario && role !== carga?.rolAnterior) setConfirmando(true)
    else void enviar()
  }

  return (
    <>
      <FormModal
        abierto
        seccion="Acceso · Usuarios"
        titulo={usuario ? `Editar ${usuario.fullName}` : 'Crear usuario'}
        {...(usuario
          ? {}
          : {
              textoGuardar: 'Crear usuario',
              iconoGuardar: 'crear' as const,
              nota: 'Recibirá un correo para crear su contraseña. Si no se puede enviar, verás una temporal.',
            })}
        guardando={guardando}
        bloqueado={guardando}
        guardarDeshabilitado={carga === null || v.invalido}
        error={errores.general}
        onCerrar={onCerrar}
        onGuardar={guardar}
      >
        {carga === null ? (
          detalle.isError ? (
            <div>
              <p role="alert">No se pudieron cargar los datos del usuario.</p>
              <Boton
                icono="reintentar"
                onClick={(e) => {
                  // El botón desaparece al recargar: el foco no debe salir de la ventana.
                  e.currentTarget.form?.focus()
                  void detalle.refetch()
                }}
              >
                Reintentar
              </Boton>
            </div>
          ) : (
            <p role="status">Cargando los datos…</p>
          )
        ) : (
          <>
            <Field
              etiqueta="Nombre completo"
              requerido
              error={v.error('fullName')}
              contador={{ valor: form.fullName, maximo: LARGO_MAXIMO.nombre }}
            >
              {(p) => (
                <InputFiltrado
                  {...p}
                  ref={nombre}
                  value={form.fullName}
                  filtrar={filtrarNombrePersona}
                  onValor={cambiar('fullName')}
                  respetarComposicion
                  maxLength={LARGO_MAXIMO.nombre}
                  autoComplete="off"
                  onBlur={() => v.tocar('fullName')}
                />
              )}
            </Field>
            <Field
              etiqueta="Correo"
              requerido
              error={v.error('email')}
              contador={{ valor: form.email, maximo: LARGO_MAXIMO.correo }}
            >
              {(p) => (
                <InputFiltrado
                  {...p}
                  type="email"
                  value={form.email}
                  filtrar={filtrarCorreo}
                  onValor={cambiar('email')}
                  maxLength={LARGO_MAXIMO.correo}
                  placeholder="nombre@dominio.com"
                  autoComplete="off"
                  onBlur={() => v.tocar('email')}
                />
              )}
            </Field>
            <div className="a-fila">
              <Field etiqueta="Teléfono celular" ancho="corto" error={v.error('phone')}>
                {(p) => (
                  <InputFiltrado
                    {...p}
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    filtrar={filtrarCelular}
                    onValor={cambiar('phone')}
                    maxLength={LARGO_MAXIMO.celular}
                    placeholder="0991234567"
                    autoComplete="off"
                    onBlur={() => v.tocar('phone')}
                  />
                )}
              </Field>
              <Field etiqueta="Cédula" ancho="corto" error={v.error('document')}>
                {(p) => (
                  <InputFiltrado
                    {...p}
                    inputMode="numeric"
                    value={form.document}
                    filtrar={filtrarCedula}
                    onValor={cambiar('document')}
                    // Deja sitio para pegarla con guion; el filtro se queda con los 10 dígitos.
                    maxLength={LARGO_MAXIMO.cedula + 2}
                    placeholder="1710034065"
                    autoComplete="off"
                    onBlur={() => v.tocar('document')}
                  />
                )}
              </Field>
            </div>
            <Field
              etiqueta="Cargo"
              error={v.error('jobTitle')}
              contador={{ valor: form.jobTitle, maximo: LARGO_MAXIMO.cargo }}
            >
              {(p) => (
                <InputFiltrado
                  {...p}
                  value={form.jobTitle}
                  filtrar={(texto) => texto}
                  onValor={cambiar('jobTitle')}
                  maxLength={LARGO_MAXIMO.cargo}
                  autoComplete="off"
                />
              )}
            </Field>
            <CampoSelect
              etiqueta="Rol"
              ancho="medio"
              error={v.error('role')}
              {...(esPropio && { ayuda: 'No puedes cambiar tu propio rol.' })}
              disabled={esPropio}
              value={role}
              onBlur={() => v.tocar('role')}
              onChange={(e) => cambiar('role')(e.target.value)}
            >
              {!usuario && <option value="">Elige un rol</option>}
              {opciones.map((c) => (
                <option key={c} value={c}>
                  {nombreRol(roles, c)}
                </option>
              ))}
            </CampoSelect>
          </>
        )}
      </FormModal>
      <ConfirmDialog
        abierto={confirmando}
        titulo="Cambiar rol"
        mensaje={`El rol de ${form.fullName.trim()} pasará de ${nombreRol(roles, carga?.rolAnterior ?? '')} a ${nombreRol(roles, role)}. El cambio rige en 15 minutos como máximo.`}
        textoConfirmar="Cambiar y guardar"
        iconoConfirmar="guardar"
        onConfirmar={() => void enviar()}
        onCancelar={() => setConfirmando(false)}
      />
    </>
  )
}
