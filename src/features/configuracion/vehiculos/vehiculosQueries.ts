import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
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

export function useVehiculos(enabled = true) {
  return useQuery({ queryKey: CLAVE_VEHICULOS, queryFn: listarVehiculos, enabled })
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
  // El aviso de pico y placa depende de la placa, el tipo, la exención y la baja.
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CLAVE_VEHICULOS }),
      queryClient.invalidateQueries({ queryKey: CLAVE_AVISO_PICO }),
    ])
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
