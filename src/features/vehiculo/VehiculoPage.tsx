import { useParams } from 'react-router'

export function VehiculoPage() {
  const { id } = useParams()
  return <h1>Vehículo {id}</h1>
}
