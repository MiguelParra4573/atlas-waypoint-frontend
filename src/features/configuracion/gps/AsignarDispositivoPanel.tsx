import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import type { Vehiculo } from '../vehiculos/vehiculosApi'
import { CLAVE_GPS, asignarDispositivo, type Dispositivo } from './gpsApi'

interface Props {
  dispositivo: Dispositivo
  vehiculos: Vehiculo[]
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function AsignarDispositivoPanel({ dispositivo, vehiculos, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [vehiculo, setVehiculo] = useState('')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const guardar = useMutation({
    mutationFn: () => asignarDispositivo(dispositivo.id, vehiculo),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: CLAVE_GPS })
      onGuardado(`Dispositivo ${dispositivo.imei} asignado`)
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  return (
    <FormModal
      abierto
      seccion="Flota · Dispositivos GPS"
      titulo={`Asignar ${dispositivo.imei}`}
      textoGuardar="Asignar"
      iconoGuardar="asignar"
      guardando={guardar.isPending}
      guardarDeshabilitado={vehiculo === ''}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      <Field
        etiqueta="Vehículo"
        requerido
        error={errores.campos.vehicleId}
        ayuda="Un vehículo admite un solo dispositivo activo."
      >
        {(p) => (
          <Select {...p} value={vehiculo} onChange={(e) => setVehiculo(e.target.value)}>
            <option value="">Elige un vehículo</option>
            {vehiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormModal>
  )
}
