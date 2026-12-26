import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { fechaHora } from '../../../shared/tiempo'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { etiquetaSeveridad, etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import '../geocercas/geocercas.css'
import {
  useErroresEnLinea,
  validarLecturasDeExceso,
  validarLimiteGlobal,
  validarParadaMinima,
  validarSinSenal,
} from '../../../shared/validacion'
import {
  CLAVE_REGLAS,
  guardarRegla,
  type CambiosRegla,
  type ReglaAlerta,
  type SeveridadRegla,
} from './reglasApi'

const SEVERIDADES: SeveridadRegla[] = ['LOW', 'MEDIUM', 'HIGH']

type ClaveParametro = 'lecturasDeExceso' | 'limiteGlobalKmh' | 'paradaMinimaS' | 'sinSenalS'

interface Parametro {
  clave: ClaveParametro
  etiqueta: string
  ayuda: string
  validar: (valor: string) => string | null
}

/** Parámetros editables por tipo de regla; GEOFENCE_EXIT y DELIVERY_DELAYED no tienen. */
const PARAMETROS: Record<ReglaAlerta['type'], Parametro[]> = {
  SPEEDING: [
    {
      clave: 'lecturasDeExceso',
      etiqueta: 'Lecturas de exceso',
      ayuda: 'Lecturas seguidas sobre el límite antes de alertar (1 a 20).',
      validar: validarLecturasDeExceso,
    },
    {
      clave: 'limiteGlobalKmh',
      etiqueta: 'Límite global (km/h)',
      ayuda: 'Rige donde la geocerca no fija su propio límite (5 a 200).',
      validar: validarLimiteGlobal,
    },
  ],
  GEOFENCE_EXIT: [],
  LONG_STOP: [
    {
      clave: 'paradaMinimaS',
      etiqueta: 'Parada mínima (s)',
      ayuda: 'Segundos detenido para considerar la parada prolongada (30 a 7200).',
      validar: validarParadaMinima,
    },
  ],
  NO_SIGNAL: [
    {
      clave: 'sinSenalS',
      etiqueta: 'Tiempo sin señal (s)',
      ayuda: 'Segundos sin posición antes de alertar (15 a 3600).',
      validar: validarSinSenal,
    },
  ],
  DELIVERY_DELAYED: [],
}

interface Props {
  regla: ReglaAlerta
}

/** Una regla de alerta: activación, severidad y los parámetros de su tipo, con su propio Guardar. */
export function ReglaAlertaCard({ regla }: Props) {
  const { avisar } = useToast()
  const cliente = useQueryClient()
  const parametros = PARAMETROS[regla.type]
  const [enabled, setEnabled] = useState(regla.enabled)
  const [severity, setSeverity] = useState<SeveridadRegla>(regla.severity)
  const [valores, setValores] = useState<Record<string, string>>(
    Object.fromEntries(parametros.map((p) => [p.clave, regla[p.clave]?.toString() ?? ''])),
  )
  const [servidor, setServidor] = useState<Record<string, string>>({})
  const [general, setGeneral] = useState<string | null>(null)

  const v = useErroresEnLinea(
    Object.fromEntries(parametros.map((p) => [p.clave, p.validar(valores[p.clave] ?? '')])),
    servidor,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const cambios: CambiosRegla = { enabled, severity }
      for (const p of parametros) cambios[p.clave] = Number(valores[p.clave])
      return guardarRegla(regla.type, cambios)
    },
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: CLAVE_REGLAS })
      avisar(`Regla «${etiquetaTipoAlerta(regla.type)}» guardada`)
    },
    onError: (e) => {
      const { campos, general: msg } = erroresDeFormulario(e)
      setServidor(campos)
      setGeneral(msg)
    },
  })

  const titulo = etiquetaTipoAlerta(regla.type)
  return (
    <section className="a-card regla" aria-label={titulo}>
      <header className="regla__cab">
        <h2 className="a-h2">{titulo}</h2>
        <span className="muted regla__fecha">
          {regla.updatedAt ? `Actualizada ${fechaHora(regla.updatedAt)}` : 'Sin cambios aún'}
        </span>
      </header>
      <label className="geo__check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          aria-label={`Regla ${titulo} activa`}
        />
        Regla activa
      </label>
      <Field etiqueta="Severidad">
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
      {parametros.map((p) => (
        <Field
          key={p.clave}
          etiqueta={p.etiqueta}
          error={v.error(p.clave)}
          ayuda={p.ayuda}
          requerido
        >
          {(c) => (
            <Input
              {...c}
              inputMode="numeric"
              value={valores[p.clave] ?? ''}
              onChange={(e) => setValores((x) => ({ ...x, [p.clave]: e.target.value }))}
              onBlur={() => v.tocar(p.clave)}
            />
          )}
        </Field>
      ))}
      {parametros.length === 0 && <p className="muted">Esta regla no tiene parámetros.</p>}
      {general && (
        <p role="alert" className="a-field__error">
          {general}
        </p>
      )}
      <div>
        <button
          type="button"
          className="a-btn a-btn--primary"
          disabled={v.invalido || guardar.isPending}
          aria-label={`Guardar regla ${titulo}`}
          onClick={() => {
            setServidor({})
            setGeneral(null)
            guardar.mutate()
          }}
        >
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </section>
  )
}
