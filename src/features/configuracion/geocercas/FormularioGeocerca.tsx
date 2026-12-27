import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Input } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import {
  filtrarKmh,
  LARGO_MAXIMO,
  leerNumero,
  useErroresEnLinea,
  validarNombre,
  validarVelocidad,
  validarVertices,
} from '../../../shared/validacion'
import { FormModal } from '../../../shared/ui/FormModal'
import { useToast } from '../../../shared/ui/useToast'
import { CampoProposito } from './CampoProposito'
import type { Vertice } from './editorPoligono'
import { crearGeocerca, editarGeocerca, type Geocerca, type Proposito } from './geocercasApi'

interface Props {
  /** `null` crea una geocerca nueva; con valor, edita esa. */
  editada: Geocerca | null
  vertices: Vertice[]
  onCerrar: () => void
  onGuardada: (geocerca: Geocerca) => void
}

interface Errores {
  campos: Record<string, string>
  general: string | null
}

const SIN_ERRORES: Errores = { campos: {}, general: null }

/** `null` si el texto está vacío (sin límite propio). */
function leerLimite(texto: string): number | null {
  return texto.trim() === '' ? null : leerNumero(texto)
}

/** Datos de la geocerca (nombre, propósito, límite, alcance); el polígono llega ya dibujado en el mapa. */
export function FormularioGeocerca({ editada, vertices, onCerrar, onGuardada }: Props) {
  const { avisar } = useToast()
  const queryClient = useQueryClient()
  const [nombre, setNombre] = useState(editada?.name ?? '')
  const [limite, setLimite] = useState(editada?.speedLimitKmh?.toString() ?? '')
  const [global, setGlobal] = useState(editada?.fleetWide ?? false)
  const [proposito, setProposito] = useState<Proposito>(editada?.purpose ?? 'OTHER')
  const [errores, setErrores] = useState<Errores>(SIN_ERRORES)

  const guardar = useMutation({
    mutationFn: (limiteKmh: number | null) =>
      editada
        ? editarGeocerca(editada.id, {
            name: nombre.trim(),
            polygon: vertices,
            speedLimitKmh: limiteKmh,
            fleetWide: global,
            purpose: proposito,
          })
        : crearGeocerca({
            name: nombre.trim(),
            polygon: vertices,
            fleetWide: global,
            purpose: proposito,
            ...(limiteKmh !== null && { speedLimitKmh: limiteKmh }),
          }),
    onSuccess: async (geocerca) => {
      await queryClient.invalidateQueries({ queryKey: ['geocercas'] })
      avisar(editada ? 'Geocerca actualizada.' : 'Geocerca creada.')
      onGuardada(geocerca)
    },
    onError: (error) => {
      const { campos, general } = erroresDeFormulario(error)
      // Los errores de vértices llegan como `polygon[2].lat`: no tienen campo propio en el panel.
      const deVertices = Object.entries(campos).find(([campo]) => campo.startsWith('polygon'))
      setErrores({ campos, general: general ?? deVertices?.[1] ?? null })
    },
  })

  const v = useErroresEnLinea(
    {
      name: validarNombre(nombre, 'El nombre', LARGO_MAXIMO.geocerca),
      speedLimitKmh: limite.trim() === '' ? null : validarVelocidad(limite),
    },
    errores.campos,
  )
  const errorPoligono = validarVertices(vertices)

  function enviar() {
    setErrores(SIN_ERRORES)
    guardar.mutate(leerLimite(limite))
  }

  return (
    <FormModal
      abierto
      seccion="Zonas · Geocercas"
      titulo={editada ? `Editar ${editada.name}` : 'Nueva geocerca'}
      onCerrar={onCerrar}
      onGuardar={enviar}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido || errorPoligono !== null}
      nota={`${vertices.length} vértices`}
      error={errores.general}
    >
      <Field
        etiqueta="Nombre"
        requerido
        error={v.error('name')}
        contador={{ valor: nombre, maximo: LARGO_MAXIMO.geocerca }}
      >
        {(p) => (
          <Input
            {...p}
            value={nombre}
            maxLength={LARGO_MAXIMO.geocerca}
            onChange={(e) => setNombre(e.target.value)}
            onBlur={() => v.tocar('name')}
          />
        )}
      </Field>
      <CampoProposito valor={proposito} onCambio={setProposito} error={errores.campos.purpose} />
      <Field
        etiqueta="Límite de velocidad (km/h)"
        ancho="corto"
        error={v.error('speedLimitKmh')}
        ayuda="Opcional. Vacío usa el límite global."
      >
        {(p) => (
          <InputFiltrado
            {...p}
            inputMode="numeric"
            value={limite}
            filtrar={filtrarKmh}
            onValor={setLimite}
            placeholder="60"
            onBlur={() => v.tocar('speedLimitKmh')}
          />
        )}
      </Field>
      {errorPoligono && (
        <p role="alert" className="a-field__error">
          {errorPoligono}
        </p>
      )}
      <label className="geo__check">
        <input type="checkbox" checked={global} onChange={(e) => setGlobal(e.target.checked)} />
        Aplica a toda la flota
      </label>
    </FormModal>
  )
}
