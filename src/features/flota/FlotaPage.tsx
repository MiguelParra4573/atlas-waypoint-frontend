import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { FlotaMapa } from './FlotaMapa'
import { pedirSnapshot, pedirVehiculos } from './flotaApi'
import { useFlotaStore } from './flotaStore'
import { filtrarVehiculos, type FiltroEstado } from './listaFlota'
import { PanelVehiculos } from './PanelVehiculos'
import { mantenerStream } from './streamFlota'

export function FlotaPage() {
  const navigate = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState<FiltroEstado>('TODOS')
  const vehiculos = useFlotaStore((s) => s.vehiculos)

  const carga = useQuery({
    queryKey: ['flota', 'inicial'],
    queryFn: async () => ({ posiciones: await pedirSnapshot(), catalogo: await pedirVehiculos() }),
  })

  useEffect(() => {
    if (!carga.data) return
    useFlotaStore.getState().cargar(carga.data.posiciones, carga.data.catalogo)
    const control = new AbortController()
    void mantenerStream(control.signal)
    return () => {
      control.abort()
      useFlotaStore.getState().reiniciar()
    }
  }, [carga.data])

  const lista = useMemo(
    () => filtrarVehiculos(Object.values(vehiculos), busqueda, estado),
    [vehiculos, busqueda, estado],
  )
  const verVehiculo = (id: string) => void navigate(`/vehiculos/${id}`)

  if (carga.isPending) return <h1>Flota</h1>
  if (carga.isError) {
    return (
      <>
        <h1>Flota</h1>
        <p role="alert">No se pudo cargar la flota.</p>
      </>
    )
  }

  return (
    <div style={{ display: 'flex', height: '100%' }}>
      <h1 hidden>Flota</h1>
      <PanelVehiculos
        vehiculos={lista}
        busqueda={busqueda}
        estado={estado}
        onBusqueda={setBusqueda}
        onEstado={setEstado}
        onSeleccionar={verVehiculo}
      />
      <div style={{ flex: 1, position: 'relative' }}>
        <FlotaMapa vehiculos={lista} onSeleccionar={verVehiculo} />
      </div>
    </div>
  )
}
