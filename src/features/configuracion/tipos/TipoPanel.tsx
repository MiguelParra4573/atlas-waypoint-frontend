import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { Field, Input } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { FormModal } from '../../../shared/ui/FormModal'
import {
  filtrarCodigo,
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarCodigoRol,
  validarNombre,
} from '../../../shared/validacion'
import { CLAVE_TIPOS, crearTipo, editarTipo, type TipoVehiculo } from './tiposApi'

interface Props {
  /** `null` crea un tipo; con un tipo, edita su nombre (el código no cambia). */
  tipo: TipoVehiculo | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function TipoPanel({ tipo, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [codigo, setCodigo] = useState(tipo?.code ?? '')
  const [nombre, setNombre] = useState(tipo?.name ?? '')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    {
      code: tipo ? null : validarCodigoRol(codigo),
      name: validarNombre(nombre, 'El nombre'),
    },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () =>
      tipo
        ? editarTipo(tipo.code, nombre.trim())
        : crearTipo({ code: codigo.trim(), name: nombre.trim() }),
    onSuccess: async (t) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_TIPOS })
      onGuardado(`Tipo "${t.name}" ${tipo ? 'actualizado' : 'creado'}`)
    },
    onError: (e) => {
      const r = erroresDeFormulario(e)
      // 409: código o nombre repetido; sin campo en la respuesta se muestra bajo el campo editable.
      if (esApiError(e) && e.status === 409 && Object.keys(r.campos).length === 0) {
        setErrores({ campos: { [tipo ? 'name' : 'code']: e.message }, general: null })
      } else {
        setErrores(r)
      }
    },
  })

  return (
    <FormModal
      abierto
      seccion="Flota · Tipos de vehículo"
      titulo={tipo ? `Editar ${tipo.code}` : 'Nuevo tipo de vehículo'}
      textoGuardar={tipo ? 'Guardar cambios' : 'Crear tipo'}
      iconoGuardar={tipo ? 'guardar' : 'crear'}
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
        etiqueta="Código"
        requerido
        ancho="medio"
        error={v.error('code')}
        ayuda="Mayúsculas, números y _ (2 a 20). No se puede cambiar después."
      >
        {(p) => (
          <InputFiltrado
            {...p}
            value={codigo}
            filtrar={filtrarCodigo}
            onValor={setCodigo}
            disabled={tipo !== null}
            placeholder="CAMION_LIGERO"
            autoComplete="off"
            onBlur={() => v.tocar('code')}
          />
        )}
      </Field>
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
    </FormModal>
  )
}
