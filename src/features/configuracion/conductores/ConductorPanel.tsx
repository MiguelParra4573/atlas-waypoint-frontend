import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import {
  filtrarCedula,
  filtrarNombrePersona,
  LARGO_MAXIMO,
  normalizarCedula,
  useErroresEnLinea,
  validarCedula,
  validarNombrePersona,
} from '../../../shared/validacion'
import { FormModal } from '../../../shared/ui/FormModal'
import type { Conductor } from './conductoresApi'
import { useCrearConductor, useEditarConductor } from './conductoresQueries'

interface Props {
  /** `null` da de alta; con un conductor, lo edita. */
  conductor: Conductor | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function ConductorPanel({ conductor, onCerrar, onGuardado }: Props) {
  const crear = useCrearConductor()
  const editar = useEditarConductor()
  const [nombre, setNombre] = useState(conductor?.fullName ?? '')
  const [documento, setDocumento] = useState(conductor?.document ?? '')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    {
      fullName: validarNombrePersona(nombre),
      document: documento.trim() === '' ? null : validarCedula(documento),
    },
    errores.campos,
  )

  async function guardar() {
    const datos = {
      fullName: nombre.trim(),
      document: documento.trim() === '' ? null : normalizarCedula(documento),
    }
    try {
      if (conductor) {
        await editar.mutateAsync({ id: conductor.id, datos })
        onGuardado(`Conductor ${datos.fullName} actualizado`)
      } else {
        await crear.mutateAsync(datos)
        onGuardado(`Conductor ${datos.fullName} creado`)
      }
    } catch (e) {
      setErrores(erroresDeFormulario(e))
    }
  }

  return (
    <FormModal
      abierto
      seccion="Flota · Conductores"
      titulo={conductor ? `Editar ${conductor.fullName}` : 'Nuevo conductor'}
      onCerrar={onCerrar}
      onGuardar={() => void guardar()}
      guardando={crear.isPending || editar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
    >
      <Field
        etiqueta="Nombre completo"
        requerido
        error={v.error('fullName')}
        contador={{ valor: nombre, maximo: LARGO_MAXIMO.nombre }}
      >
        {(p) => (
          <InputFiltrado
            {...p}
            value={nombre}
            filtrar={filtrarNombrePersona}
            onValor={setNombre}
            respetarComposicion
            maxLength={LARGO_MAXIMO.nombre}
            autoComplete="off"
            onBlur={() => v.tocar('fullName')}
          />
        )}
      </Field>
      <Field etiqueta="Documento" ancho="corto" error={v.error('document')}>
        {(p) => (
          <InputFiltrado
            {...p}
            value={documento}
            inputMode="numeric"
            filtrar={filtrarCedula}
            onValor={setDocumento}
            placeholder="1710034065"
            autoComplete="off"
            onBlur={() => v.tocar('document')}
          />
        )}
      </Field>
    </FormModal>
  )
}
