import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Input } from '../../../shared/ui/Field'
import { SidePanel } from '../../../shared/ui/SidePanel'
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

  async function guardar() {
    const datos = {
      fullName: nombre.trim(),
      document: documento.trim() === '' ? null : documento.trim(),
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
    <SidePanel
      abierto
      seccion="Flota · Conductores"
      titulo={conductor ? `Editar ${conductor.fullName}` : 'Nuevo conductor'}
      onCerrar={onCerrar}
      onGuardar={() => void guardar()}
      guardando={crear.isPending || editar.isPending}
      error={errores.general}
    >
      <Field etiqueta="Nombre completo" requerido error={errores.campos.fullName}>
        {(p) => <Input {...p} value={nombre} onChange={(e) => setNombre(e.target.value)} />}
      </Field>
      <Field etiqueta="Documento" error={errores.campos.document}>
        {(p) => <Input {...p} value={documento} onChange={(e) => setDocumento(e.target.value)} />}
      </Field>
    </SidePanel>
  )
}
