import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { etiquetaSeveridad } from '../../../shared/ui/etiquetas'
import { Field, Select } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { useErroresEnLinea } from '../../../shared/validacion'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { CamposDigitos } from './CamposDigitos'
import { CamposFranjas, type FranjaEnEdicion } from './CamposFranjas'
import { errorDeFranja, erroresDePicoYPlaca } from './picoYPlaca'
import {
  CLAVE_PICO_CONFIG,
  DIAS,
  guardarPicoYPlaca,
  type ConfiguracionPicoYPlaca,
  type DatosPicoYPlaca,
} from './picoYPlacaApi'
import { CLAVE_REGLAS, type SeveridadRegla } from './reglasApi'
import { opcionesDeTipos, useTiposDeVehiculo } from './useTiposDeVehiculo'
import { useZonas, zonaElegida } from './useZonas'

const SEVERIDADES: SeveridadRegla[] = ['LOW', 'MEDIUM', 'HIGH']
const SIN_ERRORES = { campos: {} as Record<string, string>, general: null as string | null }

interface Props {
  config: ConfiguracionPicoYPlaca
  onCerrar: () => void
  onGuardado: () => void
}

export function PicoYPlacaPanel({ config, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const catalogo = useTiposDeVehiculo()
  const { zonas, cargando, aviso } = useZonas()
  const [activa, setActiva] = useState(config.enabled)
  const [zonaId, setZonaId] = useState(config.geofenceId ?? '')
  const [franjas, setFranjas] = useState<FranjaEnEdicion[]>(() =>
    config.timeRanges.map((f, clave) => ({ ...f, clave })),
  )
  const [digitos, setDigitos] = useState(config.digitsByDay)
  const [excluidos, setExcluidos] = useState(config.excludedVehicleTypes)
  const [severity, setSeverity] = useState(config.severity)
  const [errores, setErrores] = useState(SIN_ERRORES)
  const idActiva = useId()

  const v = useErroresEnLinea(
    Object.fromEntries(franjas.map((f, i) => [`franja-${f.clave}`, errorDeFranja(franjas, i)])),
    errores.campos,
  )
  // Estos dos se ven desde el principio: no dependen de que se haya pasado por el campo.
  const faltaZona = activa && !zonaId ? 'No se puede activar sin elegir la zona' : null
  const { zona, problema } = zonaElegida(zonaId || null, zonas)

  const guardar = useMutation({
    mutationFn: () => {
      const datos: DatosPicoYPlaca = {
        enabled: activa,
        severity,
        geofenceId: zonaId || null,
        timeRanges: franjas.map(({ start, end }) => ({ start, end })),
        digitsByDay: Object.fromEntries(
          DIAS.filter((d) => digitos[d]?.length).map((d) => [d, digitos[d]]),
        ),
        excludedVehicleTypes: excluidos,
      }
      return guardarPicoYPlaca(datos)
    },
    onSuccess: async () => {
      await Promise.all([
        cliente.invalidateQueries({ queryKey: CLAVE_PICO_CONFIG }),
        cliente.invalidateQueries({ queryKey: CLAVE_REGLAS }),
        cliente.invalidateQueries({ queryKey: CLAVE_AVISO_PICO }),
      ])
      onGuardado()
    },
    onError: (e) => setErrores(erroresDePicoYPlaca(e)),
  })

  // Las activas, más la elegida aunque esté inactiva o ya no venga en la lista.
  const opciones = (zonas ?? []).filter((z) => z.active || z.id === zonaId)
  const errorActiva = faltaZona ?? errores.campos.enabled

  return (
    <FormModal
      abierto
      seccion="Operación · Reglas de alerta"
      titulo="Configurar pico y placa"
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido || faltaZona !== null || problema !== null}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores(SIN_ERRORES)
        guardar.mutate()
      }}
    >
      <p className="a-field__ayuda">
        Los horarios y dígitos iniciales salen de información pública: confírmalos con la AMT antes
        de activar. Los días sin restricción por festivo o suspensión se cargan en{' '}
        <Link to="/configuracion/feriados">Feriados</Link>.
      </p>
      <div>
        <label className="a-casilla">
          <input
            type="checkbox"
            checked={activa}
            disabled={!activa && !zonaId}
            aria-describedby={idActiva}
            onChange={(e) => setActiva(e.target.checked)}
          />
          Activa
        </label>
        {errorActiva ? (
          <p id={idActiva} role="alert" className="a-field__error">
            {errorActiva}
          </p>
        ) : (
          <p id={idActiva} className="a-field__ayuda">
            {zonaId
              ? 'Activa, avisa cuando un vehículo circula restringido dentro de la zona.'
              : 'Para activarla, elige primero la zona con el perímetro restringido.'}
          </p>
        )}
      </div>
      {aviso ? (
        <div>
          <p className="a-label">Zona</p>
          <p>{zonaId ? 'Hay una zona elegida.' : 'Sin zona elegida.'}</p>
          <p role="status" className="a-field__ayuda">
            {aviso}
          </p>
          {errores.campos.geofenceId && (
            <p role="alert" className="a-field__error">
              {errores.campos.geofenceId}
            </p>
          )}
        </div>
      ) : (
        <Field
          etiqueta="Zona"
          ancho="medio"
          error={problema ?? errores.campos.geofenceId}
          ayuda="Dibuja el perímetro en Geocercas y no lo asignes a vehículos ni a toda la flota: generaría alertas de salida de zona."
        >
          {(p) => (
            <Select
              {...p}
              value={zonaId}
              disabled={cargando}
              onChange={(e) => {
                setZonaId(e.target.value)
                setErrores(SIN_ERRORES)
              }}
            >
              <option value="">{cargando ? 'Cargando zonas…' : 'Sin zona'}</option>
              {zonaId && !zona && !cargando && (
                <option value={zonaId}>Zona que ya no existe</option>
              )}
              {opciones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.active ? z.name : `${z.name} (inactiva)`}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      {zona?.fleetWide && (
        <p role="status" className="pico-aviso is-wa">
          «{zona.name}» está marcada para toda la flota: generará alertas de salida de zona.
          Desmárcala en Geocercas.
        </p>
      )}
      <CamposFranjas
        franjas={franjas}
        onCambio={(nuevas) => {
          setFranjas(nuevas)
          setErrores(SIN_ERRORES)
        }}
        errores={v}
        errorServidor={errores.campos.timeRanges}
      />
      <CamposDigitos
        valor={digitos}
        onCambio={(nuevos) => {
          setDigitos(nuevos)
          setErrores(SIN_ERRORES)
        }}
        error={errores.campos.digitsByDay}
      />
      <fieldset className="regla__tipos">
        <legend className="a-label">Tipos de vehículo excluidos</legend>
        <p className="a-field__ayuda">Los tipos marcados no cumplen pico y placa.</p>
        {catalogo.aviso && (
          <p role="status" className="a-field__ayuda">
            {catalogo.aviso}
          </p>
        )}
        {catalogo.cargando && <p className="a-field__ayuda">Cargando tipos…</p>}
        <div className="regla__casillas">
          {opcionesDeTipos(catalogo.tipos, excluidos, config.excludedVehicleTypes).map((o) => (
            <label key={o.code} className="a-casilla">
              <input
                type="checkbox"
                checked={excluidos.includes(o.code)}
                onChange={(e) =>
                  setExcluidos((x) =>
                    e.target.checked ? [...x, o.code] : x.filter((c) => c !== o.code),
                  )
                }
              />
              {o.texto}
            </label>
          ))}
        </div>
        {errores.campos.excludedVehicleTypes && (
          <p role="alert" className="a-field__error">
            {errores.campos.excludedVehicleTypes}
          </p>
        )}
      </fieldset>
      <Field etiqueta="Severidad" ancho="medio" error={errores.campos.severity}>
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
    </FormModal>
  )
}
