import { opcionesDe } from '../../../shared/ui/catalogo'
import { Field, Select } from '../../../shared/ui/Field'
import type { SeveridadRegla } from './reglasApi'

interface Props {
  valor: SeveridadRegla
  onCambio: (valor: SeveridadRegla) => void
  error?: string | null | undefined
}

/** La gravedad de las alertas que genera una regla, en las tres ventanas de edición. */
export function CampoGravedad({ valor, onCambio, error }: Props) {
  return (
    <Field etiqueta="Gravedad" ancho="medio" error={error ?? undefined}>
      {(p) => (
        <Select {...p} value={valor} onChange={(e) => onCambio(e.target.value as SeveridadRegla)}>
          {opcionesDe('gravedad')
            .toReversed()
            .map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.etiqueta}
              </option>
            ))}
        </Select>
      )}
    </Field>
  )
}
