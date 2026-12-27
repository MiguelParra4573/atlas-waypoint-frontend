import type { ComponentProps } from 'react'
import { useHref, useLinkClickHandler } from 'react-router'
import { EnlaceBoton } from './Boton'

type Props = Omit<ComponentProps<typeof EnlaceBoton>, 'href' | 'onClick'> & { a: string }

/** Enlace con aspecto de botón hacia otra pantalla, sin recargar la aplicación. */
export function EnlaceInterno({ a, ...resto }: Props) {
  return <EnlaceBoton {...resto} href={useHref(a)} onClick={useLinkClickHandler(a)} />
}
