import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  asignarVehiculo,
  crearConductor,
  desactivarConductor,
  editarConductor,
  liberarVehiculo,
  listarConductores,
  reactivarConductor,
  type DatosConductor,
} from './conductoresApi'

export const CLAVE_CONDUCTORES = ['configuracion', 'conductores'] as const

export function useConductores() {
  return useQuery({ queryKey: CLAVE_CONDUCTORES, queryFn: listarConductores })
}

function useInvalidar() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: CLAVE_CONDUCTORES })
}

export function useCrearConductor() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: crearConductor, onSuccess: invalidar })
}

export function useEditarConductor() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, datos }: { id: string; datos: DatosConductor }) =>
      editarConductor(id, datos),
    onSuccess: invalidar,
  })
}

export function useDesactivarConductor() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: desactivarConductor, onSettled: invalidar })
}

export function useReactivarConductor() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: reactivarConductor, onSettled: invalidar })
}

export function useAsignarVehiculo() {
  return useMutation({
    mutationFn: ({ id, vehicleId }: { id: string; vehicleId: string }) =>
      asignarVehiculo(id, vehicleId),
  })
}

export function useLiberarVehiculo() {
  return useMutation({ mutationFn: liberarVehiculo })
}
