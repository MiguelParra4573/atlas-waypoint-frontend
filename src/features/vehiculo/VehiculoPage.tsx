import { useEffect } from 'react'
import { useParams } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { Boton } from '../../shared/ui/Boton'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { ToastProvider } from '../../shared/ui/Toast'
import { REFRESCO_MS } from '../alertas/alertasQueries'
import { useSeleccionStore } from '../flota/seleccionStore'
import { AlertasAbiertas } from './AlertasAbiertas'
import { CabeceraFicha } from './CabeceraFicha'
import { HistorialAlertas } from './HistorialAlertas'
import { Recorrido } from './Recorrido'
import { useVehicleAlerts, useVehicleDetail } from './vehiculoApi'
import './vehiculo.css'

/** La velocidad y la señal se quedan viejas: se vuelven a pedir mientras se mira la ficha. */
export const REFRESCO_FICHA_MS = 10_000

/** La ficha no se pudo abrir: qué pasó, y por dónde seguir. */
function SinFicha({ error, onReintentar }: { error: Error; onReintentar: () => void }) {
  // Un identificador mal escrito responde 400: para quien mira es lo mismo que no existir.
  const noExiste = esApiError(error) && (error.status === 404 || error.status === 400)
  return (
    <section className="pagina ficha ficha--aviso">
      <h1 className="a-h1">
        {noExiste ? 'Vehículo no encontrado' : 'No se pudo cargar el vehículo'}
      </h1>
      <p role="alert">
        {noExiste ? 'Puede que el enlace esté incompleto o que ya no exista.' : error.message}
      </p>
      <div className="ficha__acciones">
        {!noExiste && (
          <Boton icono="reintentar" variante="primaria" tamano="alto" onClick={onReintentar}>
            Reintentar
          </Boton>
        )}
        <EnlaceInterno a="/flota" icono="volver" tamano="alto">
          Volver a la torre
        </EnlaceInterno>
      </div>
    </section>
  )
}

function Ficha() {
  const { id = '' } = useParams()
  const detalle = useVehicleDetail(id, { refrescarCada: REFRESCO_FICHA_MS })
  const alertas = useVehicleAlerts(id, { refrescarCada: REFRESCO_MS })
  // Para que la torre, al volver atrás, muestre este vehículo.
  useEffect(() => {
    useSeleccionStore.getState().recordar(id)
  }, [id])

  // Con datos en pantalla, un refresco que falla no borra la ficha.
  const v = detalle.data
  if (!v) {
    if (detalle.isError) {
      return <SinFicha error={detalle.error} onReintentar={() => void detalle.refetch()} />
    }
    return (
      <p role="status" className="pagina">
        Cargando vehículo…
      </p>
    )
  }
  return (
    <div className="pagina ficha">
      <CabeceraFicha v={v} />
      {detalle.isError && (
        <p role="status" className="ficha__aviso is-wa">
          No se pudo actualizar. Se muestran los últimos datos recibidos.
        </p>
      )}
      <div className="ficha__rejilla">
        <Recorrido key={id} id={id} />
        <AlertasAbiertas
          placa={v.plate}
          alertas={alertas.data}
          error={alertas.isError}
          onReintentar={() => void alertas.refetch()}
        />
      </div>
      {alertas.data && <HistorialAlertas key={id} alertas={alertas.data} />}
    </div>
  )
}

export function VehiculoPage() {
  return (
    <ToastProvider>
      <Ficha />
    </ToastProvider>
  )
}
