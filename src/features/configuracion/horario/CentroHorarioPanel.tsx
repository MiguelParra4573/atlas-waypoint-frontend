import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Field, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import type { Centro } from '../centros/centrosApi'
import { aDatos } from './borrador'
import { CamposHorario } from './CamposHorario'
import { guardarHorario, type DatosHorario, type Horario } from './horarioApi'
import { useFormularioHorario } from './useFormularioHorario'

interface Props {
  /** El centro que se edita; `null` para elegir uno nuevo. */
  centro: { id: string; nombre: string } | null
  /** Centros activos sin horario propio. */
  disponibles: Centro[]
  /** Con lo que arranca el formulario: el propio del centro o, al agregar, el general. */
  inicial: DatosHorario
  onCerrar: () => void
  onGuardado: (horario: Horario, nombre: string) => void
}

export function CentroHorarioPanel({ centro, disponibles, inicial, onCerrar, onGuardado }: Props) {
  const formulario = useFormularioHorario(inicial)
  const [elegido, setElegido] = useState(centro?.id ?? '')
  const [faltaCentro, setFaltaCentro] = useState(false)
  const nombre = centro?.nombre ?? disponibles.find((c) => c.id === elegido)?.name ?? ''
  const guardar = useMutation({
    mutationFn: (datos: DatosHorario) => guardarHorario(elegido, datos),
    onSuccess: (horario) => onGuardado(horario, nombre),
    onError: (e, datos) => formulario.rechazar(e, datos),
  })

  return (
    <FormModal
      abierto
      ancha
      seccion="Operación · Horario de trabajo"
      titulo={centro ? `Horario de ${centro.nombre}` : 'Horario propio de un centro'}
      guardando={guardar.isPending}
      guardarDeshabilitado={formulario.v.invalido}
      error={formulario.errorGeneral}
      onCerrar={onCerrar}
      onGuardar={() => {
        if (!elegido) {
          setFaltaCentro(true)
          return
        }
        formulario.limpiarErrores()
        guardar.mutate(aDatos(formulario.borrador))
      }}
    >
      {!centro && (
        <Field
          etiqueta="Centro de distribución"
          requerido
          ancho="medio"
          error={
            formulario.v.error('centerId') ?? (faltaCentro && !elegido ? 'Elige un centro.' : null)
          }
        >
          {(p) => (
            <Select {...p} value={elegido} onChange={(e) => setElegido(e.target.value)}>
              <option value="">Elige un centro</option>
              {disponibles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <CamposHorario formulario={formulario} />
    </FormModal>
  )
}
