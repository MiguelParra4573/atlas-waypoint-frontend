import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AvisosContext, type TipoAviso } from './useToast'
import './primitivas.css'
import { refSalida } from './movimiento'

interface Aviso {
  id: number
  tipo: TipoAviso
  mensaje: string
}

/** Un error se queda más: suele pedir que el usuario haga algo. */
const DURACION_MS: Record<TipoAviso, number> = { ok: 6000, error: 12_000 }

const ICONO: Record<TipoAviso, string> = { ok: 'i-check', error: 'i-alert' }

/** Dueño de los avisos: se monta una vez (el layout de Configuración) y pinta la pila. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const contador = useRef(0)
  const temporizadores = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const retirar = useCallback((id: number) => {
    clearTimeout(temporizadores.current.get(id))
    temporizadores.current.delete(id)
    setAvisos((actuales) => actuales.filter((a) => a.id !== id))
  }, [])

  const pausar = useCallback((id: number) => clearTimeout(temporizadores.current.get(id)), [])

  const programar = useCallback(
    (id: number, tipo: TipoAviso) => {
      pausar(id)
      temporizadores.current.set(
        id,
        setTimeout(() => retirar(id), DURACION_MS[tipo]),
      )
    },
    [pausar, retirar],
  )

  const avisar = useCallback(
    (mensaje: string, tipo: TipoAviso = 'ok') => {
      const id = ++contador.current
      setAvisos((actuales) => [...actuales, { id, tipo, mensaje }])
      programar(id, tipo)
    },
    [programar],
  )

  useEffect(() => {
    const activos = temporizadores.current
    return () => activos.forEach((t) => clearTimeout(t))
  }, [])

  const api = useMemo(() => ({ avisar }), [avisar])

  return (
    <AvisosContext value={api}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => (
          // Con el puntero o el foco encima no se va: da tiempo de leerlo.
          <div
            key={a.id}
            ref={refSalida}
            className={`aviso aviso--${a.tipo}`}
            onMouseEnter={() => pausar(a.id)}
            onMouseLeave={() => programar(a.id, a.tipo)}
            onFocus={() => pausar(a.id)}
            onBlur={() => programar(a.id, a.tipo)}
          >
            <span className="aviso__icono" aria-hidden="true">
              <span className={`i ${ICONO[a.tipo]}`} />
            </span>
            <span className="aviso__texto">{a.mensaje}</span>
            <button
              type="button"
              className="a-icon-btn"
              aria-label="Cerrar aviso"
              onClick={() => retirar(a.id)}
            >
              <span className="i i-x" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </AvisosContext>
  )
}
