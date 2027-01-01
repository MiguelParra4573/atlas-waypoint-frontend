import type { ReactNode } from 'react'
import { Marca } from '../../shared/ui/Marca'
import './login.css'

interface Props {
  titulo: string
  subtitulo: string
  children: ReactNode
}

/** Marco de las pantallas que se usan sin haber iniciado sesión. */
export function TarjetaDeAcceso({ titulo, subtitulo, children }: Props) {
  return (
    <main className="login">
      <div className="login__card a-bp">
        <span className="corner tl" aria-hidden="true" />
        <span className="corner tr" aria-hidden="true" />
        <span className="corner bl" aria-hidden="true" />
        <span className="corner br" aria-hidden="true" />
        <Marca />
        <div style={{ marginTop: 32 }}>
          <h1 className="login__titulo">{titulo}</h1>
          <p className="login__sub">{subtitulo}</p>
        </div>
        {children}
      </div>
    </main>
  )
}
