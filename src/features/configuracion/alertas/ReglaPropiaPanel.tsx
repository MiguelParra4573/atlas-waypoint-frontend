import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { etiquetaSeveridad, etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { LARGO_MAXIMO, useErroresEnLinea, validarNombre } from '../../../shared/validacion'
import { CamposParametros } from './CamposParametros'
import { numerosDe, validarValores, valoresDe } from './parametros'
import {
  CLAVE_REGLAS,
  CONDICIONES_PROPIAS,
  crearReglaPropia,
  editarReglaPropia,
  type CondicionPropia,
  type ReglaAlerta,
  type SeveridadRegla,
} from './reglasApi'
import { useTiposDeVehiculo } from './useTiposDeVehiculo'

const SEVERIDADES: SeveridadRegla[] = ['LOW', 'MEDIUM', 'HIGH']

interface Props {
  /** `null` crea una regla; con una regla propia, la edita (la condición no cambia). */
  regla: ReglaAlerta | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

export function ReglaPropiaPanel({ regla, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const catalogo = useTiposDeVehiculo()
  const [nombre, setNombre] = useState(regla?.name ?? '')
  const [condicion, setCondicion] = useState<CondicionPropia>(
    (regla?.type as CondicionPropia | undefined) ?? 'SPEEDING',
  )
  const [valores, setValores] = useState(() => valoresDe(condicion, regla))
  const [severity, setSeverity] = useState<SeveridadRegla>(regla?.severity ?? 'MEDIUM')
  const [elegidos, setElegidos] = useState<string[]>(regla?.vehicleTypes ?? [])
  const [enabled, setEnabled] = useState(regla?.enabled ?? true)
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })
  const idErrorTipos = useId()

  const v = useErroresEnLinea(
    {
      name: validarNombre(nombre),
      ...validarValores(condicion, valores),
      vehicleTypes: elegidos.length === 0 ? 'Elige al menos un tipo de vehículo' : null,
    },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const cuerpo = {
        type: condicion,
        name: nombre.trim(),
        enabled,
        severity,
        ...numerosDe(condicion, valores),
        vehicleTypes: elegidos,
      }
      return regla?.id ? editarReglaPropia(regla.id, cuerpo) : crearReglaPropia(cuerpo)
    },
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: CLAVE_REGLAS })
      onGuardado(`Regla «${nombre.trim()}» ${regla ? 'actualizada' : 'creada'}`)
    },
    // El 409 (ya hay una regla de esa condición para un tipo) no trae campo: sale como general.
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  // Activos más los ya elegidos, que pueden estar de baja o no venir en el catálogo.
  const opciones = [
    ...catalogo.tipos
      .filter((t) => t.active || elegidos.includes(t.code))
      .map((t) => ({ code: t.code, texto: t.active ? t.name : `${t.name} (de baja)` })),
    ...(regla?.vehicleTypes ?? [])
      .filter((codigo) => !catalogo.tipos.some((t) => t.code === codigo))
      .map((codigo) => ({ code: codigo, texto: codigo })),
  ]
  const errorTipos = v.error('vehicleTypes')

  function marcar(codigo: string, marcado: boolean) {
    setElegidos((x) => (marcado ? [...x, codigo] : x.filter((c) => c !== codigo)))
    v.tocar('vehicleTypes')
  }

  return (
    <FormModal
      abierto
      seccion="Operación · Reglas de alerta"
      titulo={regla ? `Editar ${regla.name}` : 'Nueva regla'}
      textoGuardar={regla ? 'Guardar cambios' : 'Crear regla'}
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
            autoComplete="off"
          />
        )}
      </Field>
      <Field
        etiqueta="Condición"
        requerido
        ancho="medio"
        error={v.error('type')}
        ayuda={regla ? 'La condición de una regla no se puede cambiar.' : undefined}
      >
        {(p) => (
          <Select
            {...p}
            value={condicion}
            disabled={regla !== null}
            onChange={(e) => {
              const nueva = e.target.value as CondicionPropia
              setCondicion(nueva)
              setValores(valoresDe(nueva, null))
              setErrores({ campos: {}, general: null })
            }}
          >
            {CONDICIONES_PROPIAS.map((c) => (
              <option key={c} value={c}>
                {etiquetaTipoAlerta(c)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <CamposParametros
        key={condicion}
        tipo={condicion}
        valores={valores}
        errores={v}
        propia
        onValor={(clave, valor) => setValores((x) => ({ ...x, [clave]: valor }))}
      />
      <Field etiqueta="Severidad" ancho="medio" error={v.error('severity')}>
        {(p) => (
          <Select
            {...p}
            value={severity}
            onChange={(e) => setSeverity(e.target.value as SeveridadRegla)}
          >
            {SEVERIDADES.map((s) => (
              <option key={s} value={s}>
                {etiquetaSeveridad(s)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <fieldset className="regla__tipos" aria-describedby={errorTipos ? idErrorTipos : undefined}>
        <legend className="a-label">
          Tipos de vehículo<span aria-hidden="true"> *</span>
        </legend>
        {catalogo.aviso && (
          <p role="status" className="a-field__ayuda">
            {catalogo.aviso}
          </p>
        )}
        {catalogo.cargando && <p className="a-field__ayuda">Cargando tipos…</p>}
        <div className="regla__casillas">
          {opciones.map((o) => (
            <label key={o.code} className="a-casilla">
              <input
                type="checkbox"
                checked={elegidos.includes(o.code)}
                onChange={(e) => marcar(o.code, e.target.checked)}
              />
              {o.texto}
            </label>
          ))}
        </div>
        {errorTipos && (
          <p id={idErrorTipos} role="alert" className="a-field__error">
            {errorTipos}
          </p>
        )}
      </fieldset>
      <label className="a-casilla">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Regla activa
      </label>
    </FormModal>
  )
}
