import { Boton } from '../../../shared/ui/Boton'
import { EnlaceInterno } from '../../../shared/ui/EnlaceInterno'
import { noExiste } from './jornadaApi'

/** La ruta no se pudo abrir: qué pasó, y por dónde seguir. */
export function SinJornada({ error, onReintentar }: { error: Error; onReintentar: () => void }) {
  const falta = noExiste(error)
  return (
    <section className="pagina">
      <h1 className="a-h1">{falta ? 'Esta ruta no existe' : 'No pudimos cargar la ruta'}</h1>
      <p role="alert">
        {falta ? 'Puede que el enlace esté incompleto o que ya no exista.' : error.message}
      </p>
      <div className="jornada__acciones">
        {!falta && (
          <Boton icono="reintentar" variante="primaria" tamano="alto" onClick={onReintentar}>
            Reintentar
          </Boton>
        )}
        <EnlaceInterno a="/jornadas" icono="volver" tamano="alto">
          Volver a Jornadas
        </EnlaceInterno>
      </div>
    </section>
  )
}
