import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Select } from '../../../shared/ui/Field'
import { etiquetaEstadoVehiculo } from '../../../shared/ui/etiquetas'
import { FormModal } from '../../../shared/ui/FormModal'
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
  const { data: vehiculos = [] } = useVehiculos()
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
          <Select {...p} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Seleccione…</option>
            {operativos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} · {v.type} ({etiquetaEstadoVehiculo(v.status)})
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormModal>
  )
}
