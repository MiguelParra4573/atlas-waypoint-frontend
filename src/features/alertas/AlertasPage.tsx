import { useQuery } from '@tanstack/react-query'
import { pedirSnapshot } from '../flota/flotaApi'
import { PanelAlertas } from './PanelAlertas'

export function AlertasPage() {
  // Solo para nombrar cada vehículo por su placa; si falla, las alertas se ven igual.
  const flota = useQuery({ queryKey: ['alertas', 'placas'], queryFn: pedirSnapshot })
  const placas = Array.isArray(flota.data)
    ? Object.fromEntries(flota.data.flatMap((v) => (v.plate ? [[v.vehicleId, v.plate]] : [])))
    : {}

  return (
    <section className="pagina">
      <h1 className="a-h1" style={{ marginBottom: 16 }}>
        Alertas
      </h1>
      <PanelAlertas paginado placas={placas} />
    </section>
  )
}
