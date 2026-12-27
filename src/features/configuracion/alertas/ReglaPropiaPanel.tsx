import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { etiquetaSeveridad, etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { LARGO_MAXIMO, useErroresEnLinea, validarNombre } from '../../../shared/validacion'
import { CamposHorario } from './CamposHorario'
import { CamposParametros } from './CamposParametros'
import { CamposZona } from './CamposZona'
import { erroresDeHorario, HORARIO_VACIO } from './horario'
import { numerosDe, validarValores, valoresDe } from './parametros'
import {
  CLAVE_REGLAS,
  CONDICIONES_PROPIAS,
  crearReglaPropia,
  editarReglaPropia,
  type CondicionPropia,
  type CuerpoReglaPropia,
  type ReglaAlerta,
  type SeveridadRegla,
} from './reglasApi'
import { opcionesDeTipos, useTiposDeVehiculo } from './useTiposDeVehiculo'
import { useZonas, zonaElegida } from './useZonas'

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
  const [zonaId, setZonaId] = useState(regla?.geofenceId ?? '')
  const [conHorario, setConHorario] = useState(Boolean(regla?.horario))
  const [horario, setHorario] = useState(regla?.horario ?? HORARIO_VACIO)
  const idErrorTipos = useId()
  const { zonas } = useZonas()

  const esZona = condicion === 'ZONE_ENTRY'
  const esFueraDeHorario = condicion === 'OFF_HOURS'
  const usaHorario = esFueraDeHorario || (esZona && conHorario)
  // La zona desactivada o borrada se ve desde el principio. Con ella solo se puede guardar sin
  // cambiar de zona y dejando la regla apagada.
  const problemaZona = esZona ? zonaElegida(zonaId || null, zonas).problema : null
  const zonaSinCambio = zonaId !== '' && zonaId === regla?.geofenceId
  const zonaBloquea = problemaZona !== null && (enabled || !zonaSinCambio)

  const v = useErroresEnLinea(
    {
      name: validarNombre(nombre),
      ...validarValores(condicion, valores),
      vehicleTypes: elegidos.length === 0 ? 'Elige al menos un tipo de vehículo' : null,
      ...(esZona && { geofenceId: zonaId ? null : 'Elige la zona' }),
      ...(usaHorario && erroresDeHorario(horario)),
    },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      // Cada condición envía solo lo suyo: el backend rechaza (422) lo que no aplica.
      const cuerpo: CuerpoReglaPropia = {
        type: condicion,
        name: nombre.trim(),
        enabled,
        severity,
        ...numerosDe(condicion, valores),
        vehicleTypes: elegidos,
        ...(esZona && { geofenceId: zonaId }),
        ...(usaHorario && { horario }),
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

  const opciones = opcionesDeTipos(catalogo.tipos, elegidos, regla?.vehicleTypes ?? [])
  const errorTipos = v.error('vehicleTypes')

  const limpiarErrores = () => setErrores({ campos: {}, general: null })
  const camposHorario = (ayuda?: string) => (
    <CamposHorario
      valor={horario}
      onCambio={(nuevo) => {
        setHorario(nuevo)
        limpiarErrores()
      }}
      errores={v}
      errorServidor={errores.campos.horario}
      {...(ayuda && { ayuda })}
    />
  )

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
      iconoGuardar={regla ? 'guardar' : 'crear'}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido || zonaBloquea}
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
        ayuda={
          regla
            ? 'La condición de una regla no se puede cambiar.'
            : esZona || esFueraDeHorario
              ? 'Se suma a las demás reglas: no reemplaza a ninguna y puedes crear varias.'
              : undefined
        }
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
      {esZona && (
        <>
          <CamposZona
            zonaId={zonaId}
            onCambio={(nueva) => {
              setZonaId(nueva)
              limpiarErrores()
            }}
            errores={v}
            admiteApagada={zonaSinCambio && enabled}
          />
          <label className="a-casilla">
            <input
              type="checkbox"
              checked={conHorario}
              onChange={(e) => {
                setConHorario(e.target.checked)
                limpiarErrores()
              }}
            />
            Solo en un horario
          </label>
          {conHorario && camposHorario()}
        </>
      )}
      {esFueraDeHorario &&
        camposHorario(
          'Se avisa cuando el vehículo se mueve dentro de los días y horas que elijas, por ejemplo de 22:00 a 05:00.',
        )}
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
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setEnabled(e.target.checked)
            setErrores({ campos: {}, general: null })
          }}
        />
        Regla activa
      </label>
    </FormModal>
  )
}
