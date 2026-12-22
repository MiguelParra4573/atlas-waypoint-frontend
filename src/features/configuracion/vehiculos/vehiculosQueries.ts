import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cambiarEstadoVehiculo,
  consultarVehiculos,
  crearVehiculo,
  darDeBajaVehiculo,
  editarVehiculo,
  listarVehiculos,
  type ConsultaVehiculos,
  type DatosVehiculo,
  type EstadoVehiculo,
  type Vehiculo,
} from './vehiculosApi'

export const CLAVE_VEHICULOS = ['configuracion', 'vehiculos'] as const

export function useVehiculos() {
  return useQuery({ queryKey: CLAVE_VEHICULOS, queryFn: listarVehiculos })
}

/** Una página de vehículos filtrada por estado y búsqueda en el servidor. */
export function usePaginaVehiculos(consulta: ConsultaVehiculos) {
  return useQuery({
    queryKey: [...CLAVE_VEHICULOS, 'pagina', consulta],
    queryFn: () => consultarVehiculos(consulta),
    placeholderData: keepPreviousData,
  })
}

function useInvalidar() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: CLAVE_VEHICULOS })
}

export function useCrearVehiculo() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: crearVehiculo, onSuccess: invalidar })
}

interface Edicion {
  vehiculo: Vehiculo
  datos: Partial<DatosVehiculo>
  estado: EstadoVehiculo
}

/** Guarda placa, tipo y capacidad (PUT) y, si cambió, el estado (PATCH): son dos endpoints. */
export function useEditarVehiculo() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: async ({ vehiculo, datos, estado }: Edicion) => {
      let resultado = await editarVehiculo(vehiculo.id, datos)
      if (estado !== vehiculo.status) {
        resultado = await cambiarEstadoVehiculo(vehiculo.id, estado)
      }
      return resultado
    },
    onSettled: invalidar,
  })
}

export function useDarDeBajaVehiculo() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: darDeBajaVehiculo, onSettled: invalidar })
}
