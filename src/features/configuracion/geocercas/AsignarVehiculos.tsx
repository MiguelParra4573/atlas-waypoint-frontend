import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Input } from '../../../shared/ui/Field'
import { useToast } from '../../../shared/ui/useToast'
import { asignarGeocerca, listarVehiculosAsignables, type Geocerca } from './geocercasApi'

interface Props {
  geocerca: Geocerca
}

/** Asigna la geocerca a vehículos concretos: un `PUT` por vehículo, con aviso del resultado. */
export function AsignarVehiculos({ geocerca }: Props) {
  const { avisar } = useToast()
  const [busqueda, setBusqueda] = useState('')
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set())
  const vehiculos = useQuery({
    queryKey: ['vehiculos', 'asignables'],
    queryFn: listarVehiculosAsignables,
  })

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return (vehiculos.data ?? []).filter((v) => v.plate.toLowerCase().includes(texto))
  }, [vehiculos.data, busqueda])

  const asignar = useMutation({
    mutationFn: async (ids: string[]) => {
      const resultados = await Promise.allSettled(ids.map((id) => asignarGeocerca(id, geocerca.id)))
      return ids.filter((_, i) => resultados[i]?.status === 'rejected')
    },
    onSuccess: (fallidos, ids) => {
      const placas = (id: string) => vehiculos.data?.find((v) => v.id === id)?.plate ?? id
      if (fallidos.length === 0) {
        avisar(`${geocerca.name} asignada a ${ids.length} vehículo(s).`)
      } else {
        avisar(
          `Asignada a ${ids.length - fallidos.length} de ${ids.length}. Fallaron: ${fallidos.map(placas).join(', ')}.`,
          'error',
        )
      }
      setElegidos(new Set(fallidos))
    },
  })

  function alternar(id: string) {
    setElegidos((actuales) => {
      const nuevos = new Set(actuales)
      if (!nuevos.delete(id)) nuevos.add(id)
      return nuevos
    })
  }

  return (
    <div className="geo__asignar">
      <h3 className="a-h2 geo__subtitulo">Asignar vehículos</h3>
      <Input
        type="search"
        aria-label="Buscar vehículo por placa"
        placeholder="Buscar por placa"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
      {vehiculos.isPending ? (
        <p role="status" className="muted">
          Cargando vehículos…
        </p>
      ) : vehiculos.isError ? (
        <p role="alert">No se pudieron cargar los vehículos.</p>
      ) : visibles.length === 0 ? (
        <p className="muted">Ningún vehículo coincide.</p>
      ) : (
        <ul className="geo__vehiculos" aria-label="Vehículos">
          {visibles.map((v) => (
            <li key={v.id} className="geo__vehiculo">
              <label className="geo__check">
                <input
                  type="checkbox"
                  checked={elegidos.has(v.id)}
                  onChange={() => alternar(v.id)}
                />
                <span className="mono">{v.plate}</span>
                <span className="muted">{v.type}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="a-btn a-btn--primary"
        disabled={elegidos.size === 0 || asignar.isPending}
        onClick={() => asignar.mutate([...elegidos])}
      >
        {asignar.isPending ? 'Asignando…' : `Asignar a ${elegidos.size} vehículo(s)`}
      </button>
    </div>
  )
}
