import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useHref, useLinkClickHandler, useNavigate } from 'react-router'
import './cabecera.css'
import { CLASE_ICONO } from './iconos'
import type { Volver } from './origen'

interface Props {
  /** Enlace «← destino»; con él hay además barra compacta al desplazar. */
  volver?: Volver | undefined
  /** Línea sobre el título, p. ej. las migas. */
  sobretitulo?: ReactNode
  titulo: ReactNode
  /** Clases del `h1`, si no es un título corriente (una placa). */
  claseTitulo?: string | undefined
  /** Línea bajo el título. */
  detalle?: ReactNode
  /** Etiqueta de estado, junto al título. */
  estado?: ReactNode
  acciones?: ReactNode
  className?: string | undefined
}

function EnlaceVolver({ volver, oculto }: { volver: Volver; oculto?: boolean }) {
  const href = useHref(volver.a)
  const navegar = useNavigate()
  const irAlDestino = useLinkClickHandler(volver.a)

  function alPulsar(e: MouseEvent<HTMLAnchorElement>) {
    const { pasos } = volver
    // Abrir en otra pestaña sigue siendo cosa del navegador.
    if (!pasos || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return irAlDestino(e)
    }
    e.preventDefault()
    // Retroceder conserva los filtros y el desplazamiento de donde se venía.
    void navegar(-pasos)
  }

  return (
    <a href={href} className="cabpag__volver" tabIndex={oculto ? -1 : 0} onClick={alPulsar}>
      <span className={`i i-20 ${CLASE_ICONO.volver}`} aria-hidden="true" />
      {volver.destino}
    </a>
  )
}

/** `true` cuando la cabecera ya salió por arriba de la vista. */
function useFueraDeVista(activa: boolean) {
  const cabecera = useRef<HTMLElement>(null)
  const [fuera, setFuera] = useState(false)
  useEffect(() => {
    const elemento = cabecera.current
    if (!activa || !elemento || typeof IntersectionObserver !== 'function') return
    const observador = new IntersectionObserver((entradas) => {
      const entrada = entradas.at(-1)
      if (!entrada) return
      const porArriba = entrada.boundingClientRect.top < window.innerHeight / 2
      setFuera(!entrada.isIntersecting && porArriba)
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [activa])
  return { cabecera, fuera: activa && fuera }
}

/**
 * Cabecera de una pantalla. Al desplazar y si tiene «Volver», deja fija una barra compacta que no
 * ocupa sitio. La barra repite lo que ya está en la página, así que es solo para la vista: el
 * teclado y el lector de pantalla usan la cabecera de verdad.
 */
export function CabeceraPagina({
  volver,
  sobretitulo,
  titulo,
  claseTitulo = 'a-h1',
  detalle,
  estado,
  acciones,
  className,
}: Props) {
  const { cabecera, fuera } = useFueraDeVista(volver !== undefined)
  return (
    <>
      {volver && (
        <div className="cabpag__fija">
          {fuera && (
            <div className="cabpag__barra" aria-hidden="true">
              <EnlaceVolver volver={volver} oculto />
              <span className={`cabpag__compacto ${claseTitulo}`}>{titulo}</span>
              {estado}
            </div>
          )}
        </div>
      )}
      <header ref={cabecera} className={className ? `cabpag ${className}` : 'cabpag'}>
        <div className="cabpag__textos">
          {volver && <EnlaceVolver volver={volver} />}
          {sobretitulo}
          <div className="cabpag__fila">
            <h1 className={claseTitulo}>{titulo}</h1>
            {estado}
          </div>
          {detalle && <p className="cabpag__detalle">{detalle}</p>}
        </div>
        {acciones && <div className="cabpag__acciones">{acciones}</div>}
      </header>
    </>
  )
}
