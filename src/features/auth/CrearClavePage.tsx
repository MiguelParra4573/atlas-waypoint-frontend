import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { erroresDeFormulario } from '../../shared/api/erroresDeFormulario'
import { LARGO_MAXIMO, validarClaveNueva } from '../../shared/validacion'
import { useErroresEnLinea } from '../../shared/validacion/useErroresEnLinea'
import { Boton } from '../../shared/ui/Boton'
import { Field, Input } from '../../shared/ui/Field'
import { crearContrasena } from './authService'
import { TarjetaDeAcceso } from './TarjetaDeAcceso'

const secretoDe = (hash: string) => new URLSearchParams(hash.slice(1)).get('token') ?? ''

/** Crea la contraseña con el enlace del correo: recuperación o primera vez. */
export function CrearClavePage() {
  const navigate = useNavigate()
  const { hash, pathname } = useLocation()
  const [token, setToken] = useState(() => secretoDe(hash))
  const [nueva, setNueva] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [servidor, setServidor] = useState<Record<string, string>>({})
  const [general, setGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [rechazado, setRechazado] = useState(false)

  // Abrir otro enlace en la misma pestaña solo cambia el hash: la página no se vuelve a montar.
  const [hashLeido, setHashLeido] = useState(hash)
  if (hash !== hashLeido) {
    setHashLeido(hash)
    if (hash) {
      setToken(secretoDe(hash))
      setRechazado(false)
      setServidor({})
      setGeneral(null)
    }
  }

  // El secreto no se queda en la barra de direcciones ni en el historial.
  useEffect(() => {
    if (hash) void navigate(pathname, { replace: true })
  }, [hash, pathname, navigate])

  const errores = useErroresEnLinea(
    {
      newPassword: validarClaveNueva(nueva),
      confirmacion: confirmacion === nueva ? null : 'La confirmación no coincide',
    },
    servidor,
  )

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (errores.invalido) {
      for (const campo of ['newPassword', 'confirmacion']) errores.tocar(campo)
      return
    }
    setServidor({})
    setGeneral(null)
    setEnviando(true)
    try {
      await crearContrasena(token, nueva)
      void navigate('/login', {
        replace: true,
        state: { aviso: 'Contraseña guardada. Inicia sesión con ella.' },
      })
    } catch (e) {
      const { campos, general: msg } = erroresDeFormulario(e)
      setRechazado('token' in campos)
      setServidor(campos)
      setGeneral(msg)
      setEnviando(false)
    }
  }

  if (!token || rechazado) {
    return (
      <TarjetaDeAcceso titulo="Enlace no válido" subtitulo="Venció, ya se usó o está incompleto.">
        <div className="login__form">
          <p role="alert">Pide un enlace nuevo y ábrelo desde el correo más reciente.</p>
          <Link className="login__enlace" to="/recuperar-contrasena">
            Pedir otro enlace
          </Link>
          <Link className="login__enlace" to="/login">
            Volver al ingreso
          </Link>
        </div>
      </TarjetaDeAcceso>
    )
  }

  return (
    <TarjetaDeAcceso
      titulo="Crear contraseña"
      subtitulo="Al guardarla se cerrarán todas tus sesiones."
    >
      <form
        className="login__form"
        onSubmit={(e) => void enviar(e)}
        aria-busy={enviando}
        noValidate
      >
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
          {enviando ? 'Guardando…' : 'Guardar contraseña'}
        </Boton>
      </form>
    </TarjetaDeAcceso>
  )
}
