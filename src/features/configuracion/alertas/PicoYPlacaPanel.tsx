import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Combobox } from '../../../shared/ui/Combobox'
import { Field } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { useErroresEnLinea } from '../../../shared/validacion'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { CampoGravedad } from './CampoGravedad'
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
import { notaDeCambio } from './notaDeCambio'
import { CLAVE_REGLAS } from './reglasApi'
import { opcionesDeTipos, useTiposDeVehiculo } from './useTiposDeVehiculo'
import { opcionesDeZonas, useZonas, zonaElegida } from './useZonas'

const SIN_ERRORES = { campos: {} as Record<string, string>, general: null as string | null }

interface Props {
  config: ConfiguracionPicoYPlaca
  onCerrar: () => void
  onGuardado: () => void
}

/** Un apartado de la ventana, que es larga. */
function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="pico-seccion" aria-labelledby={id}>
      <h3 id={id} className="pico-seccion__titulo">
        {titulo}
      </h3>
      {children}
    </section>
  )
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

  const errorActiva = faltaZona ?? errores.campos.enabled

  return (
    <FormModal
      abierto
      seccion="Operación · Reglas de alerta"
      titulo="Editar pico y placa"
      nota={notaDeCambio(config.updatedAt)}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido || faltaZona !== null || problema !== null}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores(SIN_ERRORES)
        guardar.mutate()
      }}
    >
      <Seccion titulo="Estado y zona">
        <p className="a-field__ayuda">
          Los horarios y dígitos iniciales salen de información pública: confírmalos con la AMT
          antes de activar. Los días sin restricción por festivo o suspensión se cargan en{' '}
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
              <Combobox
                {...p}
                opciones={opcionesDeZonas(zonas, zonaId)}
                valor={zonaId || null}
                alCambiar={(o) => {
                  setZonaId(o?.valor ?? '')
                  setErrores(SIN_ERRORES)
                }}
                placeholder="Sin zona"
                textoVacio="Ninguna zona coincide"
                cargando={cargando}
              />
            )}
          </Field>
        )}
        {zona?.fleetWide && (
          <p role="status" className="pico-aviso is-wa">
            «{zona.name}» está marcada para toda la flota: generará alertas de salida de zona.
            Desmárcala en Geocercas.
          </p>
        )}
      </Seccion>
      <Seccion titulo="Cuándo rige">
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
      </Seccion>
      <Seccion titulo="Excepciones y aviso">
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
        <CampoGravedad valor={severity} onCambio={setSeverity} error={errores.campos.severity} />
      </Seccion>
    </FormModal>
  )
}
