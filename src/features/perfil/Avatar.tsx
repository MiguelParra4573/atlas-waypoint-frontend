import { iniciales } from './iniciales'

/** Círculo con las iniciales, o un icono neutro si no hay nombre. Es decorativo. */
export function Avatar({ nombre, tamano }: { nombre?: string | undefined; tamano?: 'md' | 'lg' }) {
  const letras = iniciales(nombre ?? '')
  return (
    <span className={tamano ? `avatar avatar--${tamano}` : 'avatar'} aria-hidden="true">
      {letras || <span className="i i-20 i-user" />}
    </span>
  )
}
