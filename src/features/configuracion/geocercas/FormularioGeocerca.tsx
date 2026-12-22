import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Input } from '../../../shared/ui/Field'
import { SidePanel } from '../../../shared/ui/SidePanel'
import { useToast } from '../../../shared/ui/useToast'
import type { Vertice } from './editorPoligono'
import { crearGeocerca, editarGeocerca, type Geocerca } from './geocercasApi'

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

/** `null` si el texto vacío (sin límite propio), `NaN` si no es un entero positivo. */
function leerLimite(texto: string): number | null {
  const limpio = texto.trim()
  if (limpio === '') return null
  return /^\d+$/.test(limpio) && Number(limpio) > 0 ? Number(limpio) : Number.NaN
}

/** Datos de la geocerca (nombre, límite, alcance); el polígono llega ya dibujado en el mapa. */
export function FormularioGeocerca({ editada, vertices, onCerrar, onGuardada }: Props) {
  const { avisar } = useToast()
  const queryClient = useQueryClient()
  const [nombre, setNombre] = useState(editada?.name ?? '')
  const [limite, setLimite] = useState(editada?.speedLimitKmh?.toString() ?? '')
  const [global, setGlobal] = useState(editada?.fleetWide ?? false)
  const [errores, setErrores] = useState<Errores>(SIN_ERRORES)

  const guardar = useMutation({
    mutationFn: (limiteKmh: number | null) =>
      editada
        ? editarGeocerca(editada.id, { polygon: vertices, speedLimitKmh: limiteKmh })
        : crearGeocerca({
            name: nombre.trim(),
            polygon: vertices,
            fleetWide: global,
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

  function enviar() {
    const limiteKmh = leerLimite(limite)
    const campos: Record<string, string> = {}
    if (!editada && nombre.trim() === '') campos.name = 'El nombre es obligatorio.'
    if (!editada && nombre.trim().length > 100) campos.name = 'Máximo 100 caracteres.'
    if (Number.isNaN(limiteKmh)) campos.speedLimitKmh = 'Debe ser un entero positivo.'
    if (Object.keys(campos).length > 0) {
      setErrores({ campos, general: null })
      return
    }
    setErrores(SIN_ERRORES)
    guardar.mutate(limiteKmh)
  }

  return (
    <SidePanel
      abierto
      seccion="Zonas · Geocercas"
      titulo={editada ? `Editar ${editada.name}` : 'Nueva geocerca'}
      onCerrar={onCerrar}
      onGuardar={enviar}
      guardando={guardar.isPending}
      nota={`${vertices.length} vértices`}
      error={errores.general}
    >
      <Field etiqueta="Nombre" requerido={!editada} error={errores.campos.name}>
        {(p) => (
          <Input
            {...p}
            value={nombre}
            maxLength={100}
            readOnly={Boolean(editada)}
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
      </Field>
      <Field
        etiqueta="Límite de velocidad (km/h)"
        error={errores.campos.speedLimitKmh}
        ayuda="Opcional. Vacío usa el límite global."
      >
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            value={limite}
            onChange={(e) => setLimite(e.target.value)}
          />
        )}
      </Field>
      <label className="geo__check">
        <input
          type="checkbox"
          checked={global}
          disabled={Boolean(editada)}
          onChange={(e) => setGlobal(e.target.checked)}
        />
        Aplica a toda la flota
      </label>
      {editada && (
        <p className="a-field__ayuda">
          El nombre y el alcance no se pueden cambiar después de crear la geocerca.
        </p>
      )}
    </SidePanel>
  )
}
