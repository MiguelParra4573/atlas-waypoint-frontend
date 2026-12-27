import { entradaDe, type NombreCatalogo } from './catalogo'

/** La etiqueta de un estado, con el color que le da el catálogo. */
export function EtiquetaDeEstado({
  catalogo,
  codigo,
  conIcono = false,
}: {
  catalogo: NombreCatalogo
  codigo: string
  /** Donde el color no basta para distinguir de un vistazo. */
  conIcono?: boolean
}) {
  const { etiqueta, tono, icono } = entradaDe(catalogo, codigo)
  return (
    <span className={`a-badge is-${tono}`}>
      {conIcono && <span className={`i ${icono}`} aria-hidden="true" />}
      {etiqueta}
    </span>
  )
}
