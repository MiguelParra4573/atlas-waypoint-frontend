import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { erroresDeFormulario } from '../../shared/api/erroresDeFormulario'
import { LARGO_MAXIMO, validarClaveNueva } from '../../shared/validacion'
import { useErroresEnLinea } from '../../shared/validacion/useErroresEnLinea'
import { Field, Input } from '../../shared/ui/Field'
import { Marca } from '../../shared/ui/Marca'
import { cambiarContrasena } from './authService'
import './login.css'
import { useSessionStore } from './sessionStore'
import { Boton } from '../../shared/ui/Boton'

/** Cambio de contraseña (obligatorio tras un alta o reactivación, o voluntario desde el menú). */
export function CambiarClavePage() {
  const status = useSessionStore((s) => s.status)
  const obligatorio = useSessionStore((s) => s.mustChangePassword)
  const navigate = useNavigate()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [servidor, setServidor] = useState<Record<string, string>>({})
  const [general, setGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const errores = useErroresEnLinea(
    {
      currentPassword: actual === '' ? 'La contraseña actual es obligatoria' : null,
      newPassword:
        validarClaveNueva(nueva) ??
        (nueva === actual ? 'La contraseña nueva debe ser distinta de la actual' : null),
      confirmacion: confirmacion === nueva ? null : 'La confirmación no coincide',
    },
    servidor,
  )

  if (status === 'anonymous') return <Navigate to="/login" replace />
  if (status === 'checking') return <p role="status">Cargando sesión…</p>

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (errores.invalido) {
      for (const campo of ['currentPassword', 'newPassword', 'confirmacion']) errores.tocar(campo)
      return
    }
    setServidor({})
    setGeneral(null)
    setEnviando(true)
    try {
      await cambiarContrasena(actual, nueva)
      void navigate('/login', {
        replace: true,
        state: { aviso: 'Contraseña actualizada. Inicia sesión con la nueva.' },
      })
    } catch (e) {
      const { campos, general: msg } = erroresDeFormulario(e)
      setServidor(campos)
      setGeneral(msg)
      setEnviando(false)
    }
  }

  return (
    <main className="login">
      <div className="login__card a-bp">
        <span className="corner tl" aria-hidden="true" />
        <span className="corner tr" aria-hidden="true" />
        <span className="corner bl" aria-hidden="true" />
        <span className="corner br" aria-hidden="true" />
        <Marca />
        <div style={{ marginTop: 32 }}>
          <h1 className="login__titulo">Cambiar contraseña</h1>
          <p className="login__sub">
            {obligatorio
              ? 'Debes elegir una contraseña nueva antes de continuar.'
              : 'Al cambiarla se cerrarán todas tus sesiones.'}
          </p>
        </div>
        <form
          className="login__form"
          onSubmit={(e) => void enviar(e)}
          aria-busy={enviando}
          noValidate
        >
          <Field etiqueta="Contraseña actual" error={errores.error('currentPassword')} requerido>
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="current-password"
                maxLength={LARGO_MAXIMO.clave}
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                onBlur={() => errores.tocar('currentPassword')}
              />
            )}
          </Field>
          <Field
            etiqueta="Contraseña nueva"
            error={errores.error('newPassword')}
            ayuda="12 a 72 caracteres, con mayúscula, minúscula y dígito."
            requerido
          >
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                maxLength={LARGO_MAXIMO.clave}
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                onBlur={() => errores.tocar('newPassword')}
              />
            )}
          </Field>
          <Field etiqueta="Confirmar contraseña" error={errores.error('confirmacion')} requerido>
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                maxLength={LARGO_MAXIMO.clave}
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                onBlur={() => errores.tocar('confirmacion')}
              />
            )}
          </Field>
          {general && (
            <p role="alert" className="login__error">
              {general}
            </p>
          )}
          <Boton
            type="submit"
            icono="contrasena"
            variante="primaria"
            tamano="bloque"
            disabled={enviando}
          >
            {enviando ? 'Guardando…' : 'Cambiar contraseña'}
          </Boton>
        </form>
      </div>
    </main>
  )
}
