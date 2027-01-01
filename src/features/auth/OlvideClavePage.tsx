import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { LARGO_MAXIMO, validarCorreo } from '../../shared/validacion'
import { useErroresEnLinea } from '../../shared/validacion/useErroresEnLinea'
import { Boton } from '../../shared/ui/Boton'
import { Field, Input } from '../../shared/ui/Field'
import { mensajeDeEspera, pedirEnlace } from './authService'
import { TarjetaDeAcceso } from './TarjetaDeAcceso'

/** Pide por correo el enlace para crear otra contraseña, sin pasar por un administrador. */
export function OlvideClavePage() {
  const [email, setEmail] = useState('')
  const [enviadoA, setEnviadoA] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [espera, setEspera] = useState(0)
  const correo = email.trim()
  const errores = useErroresEnLinea({ email: validarCorreo(correo) }, {})

  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (errores.invalido) {
      errores.tocar('email')
      return
    }
    setError(null)
    setEnviando(true)
    try {
      await pedirEnlace(correo)
      setEnviadoA(correo)
    } catch (e) {
      if (esApiError(e) && e.status === 429 && e.retryAfterS !== null) setEspera(e.retryAfterS)
      setError(esApiError(e) ? e.message : 'No se pudo enviar la solicitud. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  if (enviadoA) {
    return (
      <TarjetaDeAcceso titulo="Revisa tu correo" subtitulo={enviadoA}>
        <div className="login__form">
          <p role="status">
            Si ese correo tiene una cuenta activa, en unos minutos recibirás un enlace para crear tu
            contraseña. Vence en 30 minutos.
          </p>
          <p className="login__ayuda">
            ¿No llega? Revisa la carpeta de correo no deseado. Puedes pedir otro pasados 2 minutos.
          </p>
          <Boton
            icono="reintentar"
            variante="secundaria"
            tamano="bloque"
            onClick={() => setEnviadoA(null)}
          >
            Usar otro correo o pedir otro enlace
          </Boton>
          <Link className="login__enlace" to="/login">
            Volver al ingreso
          </Link>
        </div>
      </TarjetaDeAcceso>
    )
  }

  return (
    <TarjetaDeAcceso
      titulo="Recuperar contraseña"
      subtitulo="Te enviaremos un enlace para crear una nueva."
    >
      <form
        className="login__form"
        onSubmit={(e) => void enviar(e)}
        aria-busy={enviando}
        noValidate
      >
        <Field etiqueta="Correo" error={errores.error('email')} requerido>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="username"
              maxLength={LARGO_MAXIMO.correo}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => errores.tocar('email')}
            />
          )}
        </Field>
        {(error || espera > 0) && (
          <p role="alert" className="login__error">
            {espera > 0 ? mensajeDeEspera(espera) : error}
          </p>
        )}
        <Boton
          type="submit"
          icono="siguiente"
          variante="primaria"
          tamano="bloque"
          disabled={enviando || espera > 0}
        >
          {enviando ? 'Enviando…' : 'Enviar enlace'}
        </Boton>
        <Link className="login__enlace" to="/login">
          Volver al ingreso
        </Link>
      </form>
    </TarjetaDeAcceso>
  )
}
