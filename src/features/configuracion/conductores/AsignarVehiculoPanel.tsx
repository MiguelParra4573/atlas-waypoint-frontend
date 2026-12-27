import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Combobox } from '../../../shared/ui/Combobox'
import { Field } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { detalleVehiculo } from '../vehiculos/detalleVehiculo'
import { useVehiculos } from '../vehiculos/vehiculosQueries'
import type { Conductor } from './conductoresApi'
import { useAsignarVehiculo } from './conductoresQueries'

interface Props {
  conductor: Conductor
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

/** Asigna un vehículo operativo (disponible o activo) a un conductor. */
export function AsignarVehiculoPanel({ conductor, onCerrar, onGuardado }: Props) {
  const consulta = useVehiculos()
  const vehiculos = consulta.data ?? []
  const { nombreDe: nombreTipo } = useTiposDeVehiculo()
  const asignar = useAsignarVehiculo()
  const [vehicleId, setVehicleId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const operativos = vehiculos.filter((v) => v.status === 'IDLE' || v.status === 'ACTIVE')

  async function guardar() {
    if (vehicleId === '') {
      setError('Elija un vehículo')
      return
    }
    try {
      await asignar.mutateAsync({ id: conductor.id, vehicleId })
      const placa = operativos.find((v) => v.id === vehicleId)?.plate ?? ''
      onGuardado(`${placa} asignado a ${conductor.fullName}`)
    } catch (e) {
      setError(erroresDeFormulario(e).general ?? 'No se pudo asignar el vehículo')
    }
  }

  return (
    <FormModal
      abierto
      seccion="Flota · Conductores"
      titulo={`Asignar vehículo a ${conductor.fullName}`}
      textoGuardar="Asignar"
      iconoGuardar="asignar"
      onCerrar={onCerrar}
      onGuardar={() => void guardar()}
      guardando={asignar.isPending}
      error={error}
    >
      <Field etiqueta="Vehículo" requerido ayuda="Solo vehículos disponibles o activos.">
        {(p) => (
          <Combobox
            {...p}
            requerido
            opciones={operativos.map((v) => ({
              valor: v.id,
              etiqueta: v.plate,
              detalle: detalleVehiculo({
                tipo: nombreTipo(v.type),
                estado: v.status,
                capacidadKg: v.capacityKg,
              }),
            }))}
            valor={vehicleId || null}
            alCambiar={(o) => setVehicleId(o?.valor ?? '')}
            placeholder="Elige un vehículo"
            textoVacio="Ningún vehículo coincide"
            cargando={consulta.isPending}
            error={consulta.isError ? 'No se pudieron cargar los vehículos.' : null}
            alReintentar={() => void consulta.refetch()}
          />
        )}
      </Field>
    </FormModal>
  )
}
