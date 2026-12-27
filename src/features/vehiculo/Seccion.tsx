import type { ReactNode } from 'react'

/** Bloque de la ficha con su título y las marcas de registro del diseño. */
export function Seccion({
  titulo,
  className,
  children,
}: {
  titulo: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={`ficha__tarjeta a-bp${className ? ` ${className}` : ''}`}
      aria-label={titulo}
    >
      {['tl', 'tr', 'bl', 'br'].map((esquina) => (
        <span key={esquina} className={`corner ${esquina}`} aria-hidden="true" />
      ))}
      <h2 className="a-h2">{titulo}</h2>
      {children}
    </section>
  )
}
