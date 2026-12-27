import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Combobox } from '../../../shared/ui/Combobox'
import { Field } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { detalleVehiculo } from '../vehiculos/detalleVehiculo'
import { useVehiculos } from '../vehiculos/vehiculosQueries'
import { CLAVE_GPS, asignarDispositivo, type Dispositivo } from './gpsApi'

interface Props {
  dispositivo: Dispositivo
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function AsignarDispositivoPanel({ dispositivo, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const consulta = useVehiculos()
  const { nombreDe: nombreTipo } = useTiposDeVehiculo()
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
          <Combobox
            {...p}
            requerido
            opciones={(consulta.data ?? [])
              .filter((v) => v.status !== 'DECOMMISSIONED')
              .map((v) => ({
                valor: v.id,
                etiqueta: v.plate,
                detalle: detalleVehiculo({
                  tipo: nombreTipo(v.type),
                  estado: v.status,
                  capacidadKg: v.capacityKg,
                }),
              }))}
            valor={vehiculo || null}
            alCambiar={(o) => setVehiculo(o?.valor ?? '')}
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
