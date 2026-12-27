import { Boton } from './Boton'
/** Aviso cuando no se pudo descargar el código de una página. Recargar lo decide el usuario. */
export function FalloDeCarga() {
  return (
    <section role="alert" className="pagina">
      <h1 className="a-h1">No se pudo cargar la página</h1>
      <p>
        Puede que haya una versión nueva de la aplicación o que falle la conexión. Recarga para
        continuar.
      </p>
      <Boton icono="reintentar" variante="primaria" onClick={() => location.reload()}>
        Recargar
      </Boton>
    </section>
  )
}
