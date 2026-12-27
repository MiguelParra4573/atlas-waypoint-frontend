import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { etiquetaClaseFeriado } from '../../../shared/ui/etiquetas'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import {
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarFechaIso,
  validarNombre,
} from '../../../shared/validacion'
import {
  CLAVE_FERIADOS,
  crearFeriado,
  editarFeriado,
  type ClaseFeriado,
  type Feriado,
} from './feriadosApi'

const CLASES: ClaseFeriado[] = ['FERIADO', 'SUSPENSION']

/** El backend admite años de 2000 a 2100. */
function validarFecha(fecha: string): string | null {
  const error = validarFechaIso(fecha)
  if (error) return error
  return fecha >= '2000-01-01' && fecha <= '2100-12-31'
    ? null
    : 'El año debe estar entre 2000 y 2100'
}

interface Props {
  /** `null` crea uno; con un feriado, lo edita. */
  feriado: Feriado | null
  onCerrar: () => void
  onGuardado: (mensaje: string, fecha: string) => void
}

export function FeriadoPanel({ feriado, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [fecha, setFecha] = useState(feriado?.date ?? '')
  const [nombre, setNombre] = useState(feriado?.name ?? '')
  const [clase, setClase] = useState<ClaseFeriado>(feriado?.kind ?? 'FERIADO')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    { date: validarFecha(fecha), name: validarNombre(nombre) },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const datos = { date: fecha, name: nombre.trim(), kind: clase }
      return feriado ? editarFeriado(feriado.id, datos) : crearFeriado(datos)
    },
    onSuccess: async () => {
      await Promise.all([
        cliente.invalidateQueries({ queryKey: CLAVE_FERIADOS }),
        cliente.invalidateQueries({ queryKey: CLAVE_AVISO_PICO }),
      ])
      onGuardado(`«${nombre.trim()}» ${feriado ? 'actualizado' : 'creado'}`, fecha)
    },
    onError: (e) => {
      const r = erroresDeFormulario(e)
      // 409: la fecha ya está en el calendario; no trae campo.
      if (esApiError(e) && e.status === 409 && Object.keys(r.campos).length === 0) {
        setErrores({ campos: { date: e.message }, general: null })
      } else {
        setErrores(r)
      }
    },
  })

  return (
    <FormModal
      abierto
      seccion="Operación · Feriados"
      titulo={feriado ? `Editar ${feriado.name}` : 'Nuevo feriado'}
      textoGuardar={feriado ? 'Guardar cambios' : 'Crear'}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      <Field etiqueta="Fecha" requerido ancho="medio" error={v.error('date')}>
        {(p) => (
          <Input
            {...p}
            type="date"
            min="2000-01-01"
            max="2100-12-31"
            value={fecha}
            onChange={(e) => {
              setFecha(e.target.value)
              setErrores({ campos: {}, general: null })
            }}
            onBlur={() => v.tocar('date')}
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
            autoComplete="off"
          />
        )}
      </Field>
      <Field
        etiqueta="Clase"
        ancho="medio"
        error={v.error('kind')}
        ayuda="Feriado: día festivo sin restricción. Suspensión: el Municipio levanta la restricción ese día."
      >
        {(p) => (
          <Select {...p} value={clase} onChange={(e) => setClase(e.target.value as ClaseFeriado)}>
            {CLASES.map((c) => (
              <option key={c} value={c}>
                {etiquetaClaseFeriado(c)}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormModal>
  )
}
