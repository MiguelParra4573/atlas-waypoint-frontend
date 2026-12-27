import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { FormModal } from '../../../shared/ui/FormModal'
import { useErroresEnLinea } from '../../../shared/validacion'
import { CampoGravedad } from './CampoGravedad'
import { CamposParametros } from './CamposParametros'
import { notaDeCambio } from './notaDeCambio'
import { numerosDe, PARAMETROS, validarValores, valoresDe } from './parametros'
import { CLAVE_REGLAS, guardarRegla, type ReglaAlerta } from './reglasApi'

interface Props {
  regla: ReglaAlerta
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

/** Una regla de fábrica: activación, gravedad y los parámetros de su tipo. */
export function ReglaGeneralPanel({ regla, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [enabled, setEnabled] = useState(regla.enabled)
  const [severity, setSeverity] = useState(regla.severity)
  const [valores, setValores] = useState(() => valoresDe(regla.type, regla))
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })
  const v = useErroresEnLinea(validarValores(regla.type, valores), errores.campos)
  const titulo = etiquetaTipoAlerta(regla.type)

  const guardar = useMutation({
    mutationFn: () =>
      guardarRegla(regla.type, { enabled, severity, ...numerosDe(regla.type, valores) }),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: CLAVE_REGLAS })
      onGuardado(`Regla «${titulo}» guardada`)
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  return (
    <FormModal
      abierto
      seccion="Operación · Reglas de alerta"
      titulo={`Editar ${titulo}`}
      nota={notaDeCambio(regla.updatedAt)}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      <label className="a-casilla">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Regla activa
      </label>
      <CampoGravedad valor={severity} onCambio={setSeverity} error={v.error('severity')} />
      <CamposParametros
        tipo={regla.type}
        valores={valores}
        errores={v}
        onValor={(clave, valor) => setValores((x) => ({ ...x, [clave]: valor }))}
      />
      {PARAMETROS[regla.type].length === 0 && (
        <p className="muted">Esta regla no tiene parámetros.</p>
      )}
    </FormModal>
  )
}
