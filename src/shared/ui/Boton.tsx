import type { ComponentPropsWithRef, ReactNode } from 'react'
import { CLASE_ICONO, type NombreIcono } from './iconos'
import './primitivas.css'
import './boton.css'

interface Aspecto {
  /** Obligatorio: ningún botón de acción va sin icono. */
  icono: NombreIcono
  variante?: 'primaria' | 'secundaria' | 'peligro' | undefined
  tamano?: 'sm' | 'alto' | 'bloque' | undefined
}

const CLASE_VARIANTE = {
  primaria: 'a-btn--primary',
  secundaria: 'a-btn--secondary',
  peligro: 'a-btn--danger',
}
const CLASE_TAMANO = { sm: 'a-btn--sm', alto: 'a-btn--alto', bloque: 'a-btn--block' }

function clases({ variante = 'secundaria', tamano }: Aspecto, extra: string | undefined): string {
  return ['a-btn', CLASE_VARIANTE[variante], tamano && CLASE_TAMANO[tamano], extra]
    .filter(Boolean)
    .join(' ')
}

/** El icono es decorativo: el nombre accesible sale del texto o del `aria-label`. */
function contenido(icono: NombreIcono, texto: ReactNode) {
  const dibujo = <span className={`i ${CLASE_ICONO[icono]}`} aria-hidden="true" />
  const rotulo = <span className="a-btn__texto">{texto}</span>
  return icono === 'siguiente' ? (
    <>
      {rotulo}
      {dibujo}
    </>
  ) : (
    <>
      {dibujo}
      {rotulo}
    </>
  )
}

export function Boton({
  icono,
  variante,
  tamano,
  className,
  title,
  type = 'button',
  children,
  ...resto
}: Aspecto & ComponentPropsWithRef<'button'>) {
  return (
    <button
      {...resto}
      type={type}
      className={clases({ icono, variante, tamano }, className)}
      // Donde el texto se oculta (tablas en ventanas medianas), queda la ayuda al pasar el cursor.
      title={title ?? resto['aria-label']}
    >
      {contenido(icono, children)}
    </button>
  )
}

/** Enlace con aspecto de botón, para lo que navega o descarga. */
export function EnlaceBoton({
  icono,
  variante,
  tamano,
  className,
  children,
  ...resto
}: Aspecto & ComponentPropsWithRef<'a'>) {
  return (
    <a {...resto} className={clases({ icono, variante, tamano }, className)}>
      {contenido(icono, children)}
    </a>
  )
}
