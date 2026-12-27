import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Input } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import {
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarHora,
  validarNombre,
  validarRangoHorario,
} from '../../../shared/validacion'
import { CLAVE_PLANTILLAS, crearPlantilla, editarPlantilla, type Plantilla } from './plantillasApi'

interface Props {
  /** `null` crea una plantilla; con una plantilla, la edita. */
  plantilla: Plantilla | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function PlantillaPanel({ plantilla, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [nombre, setNombre] = useState(plantilla?.name ?? '')
  const [inicio, setInicio] = useState(plantilla?.startTime.slice(0, 5) ?? '')
  const [fin, setFin] = useState(plantilla?.endTime.slice(0, 5) ?? '')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    {
      name: validarNombre(nombre, 'El nombre'),
      startTime: validarHora(inicio, 'La hora de inicio'),
      endTime: validarHora(fin, 'La hora de fin') ?? validarRangoHorario(inicio, fin),
    },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const datos = { name: nombre.trim(), startTime: inicio, endTime: fin }
      return plantilla ? editarPlantilla(plantilla.id, datos) : crearPlantilla(datos)
    },
    onSuccess: async (p) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_PLANTILLAS })
      onGuardado(`Plantilla "${p.name}" ${plantilla ? 'actualizada' : 'creada'}`)
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  return (
    <FormModal
      abierto
      seccion="Operación · Plantillas de ventana"
      titulo={plantilla ? 'Editar plantilla' : 'Nueva plantilla de ventana'}
      textoGuardar={plantilla ? 'Guardar cambios' : 'Crear plantilla'}
      iconoGuardar={plantilla ? 'guardar' : 'crear'}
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
        etiqueta="Nombre"
        requerido
        error={v.error('name')}
        contador={{ valor: nombre, maximo: LARGO_MAXIMO.nombre }}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={LARGO_MAXIMO.nombre}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onBlur={() => v.tocar('name')}
          />
        )}
      </Field>
      <div className="a-fila">
        <Field etiqueta="Hora de inicio" requerido ancho="medio" error={v.error('startTime')}>
          {(p) => (
            <Input
              {...p}
              type="time"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              onBlur={() => v.tocar('startTime')}
            />
          )}
        </Field>
        <Field etiqueta="Hora de fin" requerido ancho="medio" error={v.error('endTime')}>
          {(p) => (
            <Input
              {...p}
              type="time"
              value={fin}
              onChange={(e) => setFin(e.target.value)}
              onBlur={() => v.tocar('endTime')}
            />
          )}
        </Field>
      </div>
    </FormModal>
  )
}
