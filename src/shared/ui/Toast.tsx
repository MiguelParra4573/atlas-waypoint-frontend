import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AvisosContext, type TipoAviso } from './useToast'
import './primitivas.css'
import { refSalida } from './movimiento'

interface Aviso {
  id: number
  tipo: TipoAviso
  mensaje: string
}

const DURACION_MS = 5000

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

  const avisar = useCallback(
    (mensaje: string, tipo: TipoAviso = 'ok') => {
      const id = ++contador.current
      setAvisos((actuales) => [...actuales, { id, tipo, mensaje }])
      temporizadores.current.set(
        id,
        setTimeout(() => retirar(id), DURACION_MS),
      )
    },
    [retirar],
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
          <div key={a.id} ref={refSalida} className={`aviso aviso--${a.tipo}`}>
            <span>{a.mensaje}</span>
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
