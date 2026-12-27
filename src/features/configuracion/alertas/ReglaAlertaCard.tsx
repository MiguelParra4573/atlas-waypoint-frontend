import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { fechaHora } from '../../../shared/tiempo'
import { Field, Select } from '../../../shared/ui/Field'
import { etiquetaSeveridad, etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import '../geocercas/geocercas.css'
import { useErroresEnLinea } from '../../../shared/validacion'
import { CamposParametros } from './CamposParametros'
import { numerosDe, PARAMETROS, validarValores, valoresDe } from './parametros'
import { CLAVE_REGLAS, guardarRegla, type ReglaAlerta, type SeveridadRegla } from './reglasApi'
import { Boton } from '../../../shared/ui/Boton'

const SEVERIDADES: SeveridadRegla[] = ['LOW', 'MEDIUM', 'HIGH']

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
  const [valores, setValores] = useState(() => valoresDe(regla.type, regla))
  const [servidor, setServidor] = useState<Record<string, string>>({})
  const [general, setGeneral] = useState<string | null>(null)

  const v = useErroresEnLinea(validarValores(regla.type, valores), servidor)

  const guardar = useMutation({
    mutationFn: () =>
      guardarRegla(regla.type, { enabled, severity, ...numerosDe(regla.type, valores) }),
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
        <h3 className="a-h2">{titulo}</h3>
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
      <Field etiqueta="Severidad" ancho="medio">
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
      <CamposParametros
        tipo={regla.type}
        valores={valores}
        errores={v}
        onValor={(clave, valor) => setValores((x) => ({ ...x, [clave]: valor }))}
      />
      {parametros.length === 0 && <p className="muted">Esta regla no tiene parámetros.</p>}
      {general && (
        <p role="alert" className="a-field__error">
          {general}
        </p>
      )}
      <div>
        <Boton
          icono="guardar"
          variante="primaria"
          disabled={v.invalido || guardar.isPending}
          aria-label={`Guardar regla ${titulo}`}
          onClick={() => {
            setServidor({})
            setGeneral(null)
            guardar.mutate()
          }}
        >
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </Boton>
      </div>
    </section>
  )
}
