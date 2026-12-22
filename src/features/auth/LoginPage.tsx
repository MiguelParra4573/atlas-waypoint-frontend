import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Marca } from '../../shared/ui/Marca'
import { login, mensajeDeLogin } from './authService'
import './login.css'
import { useSessionStore } from './sessionStore'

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
          {error && (
            <p role="alert" className="login__error">
              {error}
            </p>
          )}
          <button type="submit" className="a-btn a-btn--primary a-btn--block" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </div>
    </main>
  )
}
