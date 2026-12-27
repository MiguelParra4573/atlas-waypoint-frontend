import { Field } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import type { ErroresEnLinea } from '../../../shared/validacion'
import { PARAMETROS, type ValoresParametros } from './parametros'
import type { TipoRegla } from './reglasApi'

interface Props {
  tipo: TipoRegla
  valores: ValoresParametros
  errores: ErroresEnLinea
  /** En una regla propia, no en la general. */
  propia?: boolean
  onValor: (clave: string, valor: string) => void
}

/** Los campos numéricos del tipo de regla; los comparten las ventanas de fábrica y propias. */
export function CamposParametros({ tipo, valores, errores, propia = false, onValor }: Props) {
  return PARAMETROS[tipo].map((p) => (
    <Field
      key={p.clave}
      etiqueta={(propia ? p.enPropia?.etiqueta : undefined) ?? p.etiqueta}
      error={errores.error(p.clave)}
      ayuda={(propia ? p.enPropia?.ayuda : undefined) ?? p.ayuda}
      requerido
      ancho="corto"
    >
      {(c) => (
        <InputFiltrado
          {...c}
          inputMode="numeric"
          value={valores[p.clave] ?? ''}
          filtrar={p.filtrar}
          onValor={(valor) => onValor(p.clave, valor)}
          onBlur={() => errores.tocar(p.clave)}
        />
      )}
    </Field>
  ))
}
