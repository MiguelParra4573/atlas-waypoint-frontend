import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Combobox } from '../../../shared/ui/Combobox'
import { Field } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { CLAVE_ENTREGAS, listarVehiculosAsignables } from '../../configuracion/entregas/entregasApi'
import { detalleVehiculo } from '../../configuracion/vehiculos/detalleVehiculo'
import type { Jornada } from '../types'
import { cambiarVehiculo } from './jornadaApi'
import type { Cambio } from './useCambios'

interface Props {
  jornada: Jornada
  hacer: (cambio: Cambio) => Promise<Jornada>
  onCambiado: (placa: string) => void
  onCerrar: () => void
}

export function CambiarVehiculo({ jornada: j, hacer, onCambiado, onCerrar }: Props) {
  const [elegido, setElegido] = useState<string | null>(null)
  const vehiculos = useQuery({
    queryKey: [...CLAVE_ENTREGAS, 'vehiculos'],
    queryFn: listarVehiculosAsignables,
  })
  const cambio = useMutation({
    mutationFn: (vehicleId: string) =>
      hacer((version) => cambiarVehiculo(j.id, version, vehicleId)),
    onSuccess: (nueva) => onCambiado(nueva.vehicle.plate),
  })
  const errores = cambio.error ? erroresDeFormulario(cambio.error) : null
  const opciones = (vehiculos.data ?? [])
    .filter((v) => v.acceptsDeliveries && v.id !== j.vehicle.id)
    .map((v) => ({
      valor: v.id,
      etiqueta: v.plate,
      detalle: detalleVehiculo({
        tipo: v.typeName,
        estado: v.status,
        capacidadKg: v.capacityKg,
      }),
    }))

  return (
    <FormModal
      abierto
      seccion={`Jornadas · ${j.vehicle.plate}`}
      titulo="Cambiar vehículo"
      textoGuardar="Cambiar"
      iconoGuardar="asignar"
      guardando={cambio.isPending}
      // Cerrar a medias perdería la respuesta; la petición tiene tope de tiempo.
      bloqueado={cambio.isPending}
      guardarDeshabilitado={elegido === null}
      error={errores?.general ?? null}
      onCerrar={onCerrar}
      onGuardar={() => {
        if (elegido !== null) cambio.mutate(elegido)
      }}
    >
      <Field etiqueta="Vehículo nuevo" error={errores?.campos.vehicleId} requerido>
        {(p) => (
          <Combobox
            {...p}
            opciones={opciones}
            valor={elegido}
            cargando={vehiculos.isPending}
            error={vehiculos.isError ? 'No se pudieron cargar los vehículos.' : null}
            alReintentar={() => void vehiculos.refetch()}
            placeholder="Busca por placa"
            textoVacio="No hay otro vehículo operativo"
            alCambiar={(opcion) => {
              setElegido(opcion?.valor ?? null)
              cambio.reset()
            }}
          />
        )}
      </Field>
    </FormModal>
  )
}
