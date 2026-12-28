import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Input } from '../../../shared/ui/Field'
import { useToast } from '../../../shared/ui/useToast'
import {
  asignarGeocerca,
  desasignarGeocerca,
  listarAsignados,
  listarVehiculosAsignables,
  type Geocerca,
} from './geocercasApi'
import { Boton } from '../../../shared/ui/Boton'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'

interface Props {
  geocerca: Geocerca
}

/** Asigna la geocerca a vehículos concretos: un `PUT` por vehículo, con aviso del resultado. */
export function AsignarVehiculos({ geocerca }: Props) {
  const { avisar } = useToast()
  const { nombreDe: nombreTipo } = useTiposDeVehiculo()
  const queryClient = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set())
  const vehiculos = useQuery({
    queryKey: ['vehiculos', 'asignables'],
    queryFn: listarVehiculosAsignables,
  })

  const claveAsignados = ['geocercas', 'asignados', geocerca.id]
  const asignados = useQuery({
    queryKey: claveAsignados,
    queryFn: ({ signal }) => listarAsignados(geocerca.id, { signal }),
  })
  const idsAsignados = useMemo(
    () => new Set((asignados.data ?? []).map((v) => v.id)),
    [asignados.data],
  )

  const todosAsignados =
    !!vehiculos.data?.length && vehiculos.data.every((v) => idsAsignados.has(v.id))

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return (vehiculos.data ?? []).filter(
      (v) => !idsAsignados.has(v.id) && v.plate.toLowerCase().includes(texto),
    )
  }, [vehiculos.data, busqueda, idsAsignados])

  const desasignar = useMutation({
    mutationFn: (vehicleId: string) => desasignarGeocerca(vehicleId, geocerca.id),
    onSuccess: async (_, vehicleId) => {
      await queryClient.invalidateQueries({ queryKey: claveAsignados })
      const placa = vehiculos.data?.find((v) => v.id === vehicleId)?.plate ?? 'Vehículo'
      avisar(`${placa} desasignado de ${geocerca.name}.`)
    },
    onError: (e) => avisar(e.message, 'error'),
  })

  const asignar = useMutation({
    mutationFn: async (ids: string[]) => {
      const resultados = await Promise.allSettled(ids.map((id) => asignarGeocerca(id, geocerca.id)))
      return ids.filter((_, i) => resultados[i]?.status === 'rejected')
    },
    onSuccess: async (fallidos, ids) => {
      await queryClient.invalidateQueries({ queryKey: claveAsignados })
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
      <h3 className="a-h2 geo__subtitulo">Vehículos asignados</h3>
      {asignados.isPending ? (
        <p role="status" className="muted">
          Cargando asignados…
        </p>
      ) : asignados.isError ? (
        <p role="alert">No se pudieron cargar los vehículos asignados.</p>
      ) : (asignados.data ?? []).length === 0 ? (
        <p className="muted">Ningún vehículo asignado.</p>
      ) : (
        <ul className="geo__vehiculos" aria-label="Vehículos asignados">
          {(asignados.data ?? []).map((v) => (
            <li key={v.id} className="geo__vehiculo">
              <span className="mono">{v.plate}</span>
              <span className="muted">{nombreTipo(v.type)}</span>
              <Boton
                icono="liberar"
                tamano="sm"
                aria-label={`Desasignar ${v.plate}`}
                disabled={desasignar.isPending}
                onClick={() => desasignar.mutate(v.id)}
              >
                Desasignar
              </Boton>
            </li>
          ))}
        </ul>
      )}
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
        <p className="muted">
          {todosAsignados ? 'Todos los vehículos ya están asignados.' : 'Ningún vehículo coincide.'}
        </p>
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
                <span className="muted">{nombreTipo(v.type)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <Boton
        icono="asignar"
        variante="primaria"
        disabled={elegidos.size === 0 || asignar.isPending}
        onClick={() => asignar.mutate([...elegidos])}
      >
        {asignar.isPending ? 'Asignando…' : `Asignar a ${elegidos.size} vehículo(s)`}
      </Boton>
    </div>
  )
}
