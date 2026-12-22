import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { Field, Input } from '../../../shared/ui/Field'
import { SidePanel } from '../../../shared/ui/SidePanel'
import {
  normalizarImei,
  useErroresEnLinea,
  validarImei,
  validarTexto,
} from '../../../shared/validacion'
import { CLAVE_GPS, crearDispositivo, editarDispositivo, type Dispositivo } from './gpsApi'

interface Props {
  /** `null` crea un dispositivo; con uno, lo edita. */
  dispositivo: Dispositivo | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function DispositivoPanel({ dispositivo, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [imei, setImei] = useState(dispositivo?.imei ?? '')
  const [modelo, setModelo] = useState(dispositivo?.model ?? '')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    { imei: validarImei(imei), model: validarTexto(modelo, 'El modelo', 80) },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const datos = { imei: normalizarImei(imei), model: modelo.trim() }
      return dispositivo ? editarDispositivo(dispositivo.id, datos) : crearDispositivo(datos)
    },
    onSuccess: async (d) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_GPS })
      onGuardado(`Dispositivo ${d.imei} ${dispositivo ? 'actualizado' : 'creado'}`)
    },
    onError: (e) => {
      const r = erroresDeFormulario(e)
      // 409: IMEI repetido.
      if (esApiError(e) && e.status === 409 && Object.keys(r.campos).length === 0) {
        setErrores({ campos: { imei: e.message }, general: null })
      } else {
        setErrores(r)
      }
    },
  })

  return (
    <SidePanel
      abierto
      seccion="Flota · Dispositivos GPS"
      titulo={dispositivo ? `Editar ${dispositivo.imei}` : 'Nuevo dispositivo GPS'}
      textoGuardar={dispositivo ? 'Guardar cambios' : 'Crear dispositivo'}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      <Field
        etiqueta="IMEI"
        requerido
        error={v.error('imei')}
        ayuda="15 dígitos; se aceptan espacios y guiones."
      >
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            value={imei}
            onChange={(e) => setImei(e.target.value)}
            onBlur={() => v.tocar('imei')}
          />
        )}
      </Field>
      <Field etiqueta="Modelo" requerido error={v.error('model')}>
        {(p) => (
          <Input
            {...p}
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            onBlur={() => v.tocar('model')}
          />
        )}
      </Field>
    </SidePanel>
  )
}
