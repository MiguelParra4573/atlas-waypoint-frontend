import { entradaDe, type NombreCatalogo } from './catalogo'

/** La etiqueta de un estado, con el color que le da el catálogo. */
export function EtiquetaDeEstado({
  catalogo,
  codigo,
}: {
  catalogo: NombreCatalogo
  codigo: string
}) {
  const { etiqueta, tono } = entradaDe(catalogo, codigo)
  return <span className={`a-badge is-${tono}`}>{etiqueta}</span>
}
