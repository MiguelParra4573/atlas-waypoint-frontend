import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { login, mensajeDeLogin } from './authService'
import { useSessionStore } from './sessionStore'

interface LoginLocationState {
  from?: string
}

export function LoginPage() {
  const status = useSessionStore((s) => s.status)
  const navigate = useNavigate()
  const destino = (useLocation().state as LoginLocationState | null)?.from ?? '/flota'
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
      void navigate(destino, { replace: true })
    } catch (e) {
      setError(mensajeDeLogin(e))
      setEnviando(false)
    }
  }

  return (
    <main className="login">
      <form className="login__form" onSubmit={(e) => void enviar(e)} aria-busy={enviando}>
        <h1>Atlas Waypoint</h1>
        <p>Torre de control de flota</p>
        <label htmlFor="email">Correo electrónico</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="password">Contraseña</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  )
}
