import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Marca } from '../../shared/ui/Marca'
import { esApiError } from '../../shared/api/problem'
import { LARGO_MAXIMO } from '../../shared/validacion'
import { login, mensajeDeEspera, mensajeDeLogin } from './authService'
import './login.css'
import { useSessionStore } from './sessionStore'
import { Boton } from '../../shared/ui/Boton'

interface LoginLocationState {
  from?: string
  aviso?: string
}

export function LoginPage() {
  const status = useSessionStore((s) => s.status)
  const navigate = useNavigate()
  const estado = useLocation().state as LoginLocationState | null
  const destino = estado?.from ?? '/flota'
  const aviso = estado?.aviso
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [espera, setEspera] = useState(0)

  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  if (status === 'authenticated') return <Navigate to={destino} replace />

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await login(email.trim(), password)
      void navigate(destino, { replace: true, state: null })
    } catch (e) {
      setError(mensajeDeLogin(e))
      if (esApiError(e) && e.status === 429 && e.retryAfterS !== null) setEspera(e.retryAfterS)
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
          <h1 className="login__titulo">Torre de control</h1>
          <p className="login__sub">Ingresa con tu cuenta de operación.</p>
        </div>
        <form className="login__form" onSubmit={(e) => void enviar(e)} aria-busy={enviando}>
          <div className="a-field">
            <label className="a-label" htmlFor="email">
              Correo
            </label>
            <input
              id="email"
              className="a-input"
              type="email"
              autoComplete="username"
              maxLength={LARGO_MAXIMO.correo}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="a-field">
            <label className="a-label" htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              className="a-input"
              type="password"
              autoComplete="current-password"
              maxLength={LARGO_MAXIMO.clave}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {aviso && !error && (
            <p role="status" className="login__aviso">
              {aviso}
            </p>
          )}
          {(error || espera > 0) && (
            <p role="alert" className="login__error">
              {espera > 0 ? mensajeDeEspera(espera) : error}
            </p>
          )}
          <Boton
            type="submit"
            icono="ingresar"
            variante="primaria"
            tamano="bloque"
            disabled={enviando || espera > 0}
          >
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </Boton>
          <Link className="login__enlace" to="/recuperar-contrasena">
            ¿Olvidaste tu contraseña?
          </Link>
        </form>
      </div>
    </main>
  )
}
