import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { enumerar, textoFranjas } from '../../../shared/picoYPlaca'
import { fechaHora } from '../../../shared/tiempo'
import { etiquetaSeveridad, tonoSeveridad } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import {
  CLAVE_PICO_CONFIG,
  DIAS,
  leerPicoYPlaca,
  NOMBRE_DIA,
  type ConfiguracionPicoYPlaca,
} from './picoYPlacaApi'
import { PicoYPlacaPanel } from './PicoYPlacaPanel'
import { useTiposDeVehiculo } from './useTiposDeVehiculo'
import { useZonas, zonaElegida } from './useZonas'
import { Boton } from '../../../shared/ui/Boton'

function Resumen({ config }: { config: ConfiguracionPicoYPlaca }) {
  const { nombreDe } = useTiposDeVehiculo()
  const { zonas, cargando, aviso } = useZonas()
  const { zona, problema } = zonaElegida(config.geofenceId, zonas)
  const conRestriccion = DIAS.filter((d) => config.digitsByDay[d]?.length)

  return (
    <>
      <dl className="a-kv">
        <dt>Zona</dt>
        <dd>
          {!config.geofenceId
            ? 'Sin elegir'
            : (zona?.name ?? (cargando ? 'Cargando…' : 'Zona elegida'))}
          {zona && !zona.active && ' (inactiva)'}
        </dd>
        <dt>Franjas</dt>
        <dd>{textoFranjas(config.timeRanges)}</dd>
        <dt>Dígitos</dt>
        <dd>
          {conRestriccion.length === 0 ? (
            'Ningún día tiene restricción'
          ) : (
            <ul className="pico-resumen__dias">
              {conRestriccion.map((d) => (
                <li key={d}>
                  {NOMBRE_DIA[d]}: {enumerar(config.digitsByDay[d] ?? [])}
                </li>
              ))}
            </ul>
          )}
        </dd>
        <dt>Tipos excluidos</dt>
        <dd>{config.excludedVehicleTypes.map(nombreDe).join(', ') || 'Ninguno'}</dd>
        <dt>Severidad</dt>
        <dd>
          <span className={`a-badge is-${tonoSeveridad(config.severity)}`}>
            {etiquetaSeveridad(config.severity)}
          </span>
        </dd>
      </dl>
      {config.geofenceId && aviso && <p className="a-field__ayuda">{aviso}</p>}
      {problema && <p className="pico-aviso is-wa">{problema}</p>}
      {zona?.fleetWide && (
        <p className="pico-aviso is-wa">
          «{zona.name}» está marcada para toda la flota: genera alertas de salida de zona.
        </p>
      )}
    </>
  )
}

/** Bloque «Pico y placa» de Reglas de alerta: resumen legible y su formulario. */
export function PicoYPlacaBloque() {
  const consulta = useQuery({ queryKey: CLAVE_PICO_CONFIG, queryFn: leerPicoYPlaca })
  const { avisar } = useToast()
  const [editando, setEditando] = useState(false)
  const config = consulta.data

  return (
    <div className="reglas-bloque">
      <h2 className="a-h2">Pico y placa</h2>
      <p className="muted reglas-bloque__nota">
        Avisa cuando un vehículo circula restringido por su placa dentro de la zona elegida.
      </p>
      {consulta.isPending && <p role="status">Cargando pico y placa…</p>}
      {consulta.isError && !config && (
        <p role="alert">No se pudo cargar la configuración de pico y placa.</p>
      )}
      {config && (
        <article className="a-card regla pico-resumen" aria-label="Pico y placa">
          <header className="regla__cab">
            <span className={`a-badge ${config.enabled ? 'is-ok' : 'is-ne'}`}>
              {config.enabled ? 'Activa' : 'Inactiva'}
            </span>
            <span className="muted regla__fecha">
              {config.updatedAt ? `Actualizada ${fechaHora(config.updatedAt)}` : 'Sin cambios aún'}
            </span>
          </header>
          <Resumen config={config} />
          <div>
            <Boton
              icono="ajustes"
              variante="primaria"
              tamano="alto"
              aria-label="Configurar pico y placa"
              onClick={() => setEditando(true)}
            >
              Configurar
            </Boton>
          </div>
        </article>
      )}
      {editando && config && (
        <PicoYPlacaPanel
          config={config}
          onCerrar={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false)
            avisar('Pico y placa guardado')
          }}
        />
      )}
    </div>
  )
}
