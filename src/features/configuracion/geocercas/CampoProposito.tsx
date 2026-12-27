import { MarcaDeZona } from '../../../shared/mapa/MarcaDeZona'
import { codigosDe, entradaDe } from '../../../shared/ui/catalogo'
import type { Proposito } from './geocercasApi'

const PARA_QUE: Record<Proposito, string> = {
  DELIVERY: 'Sector donde se reparte.',
  SLOW_ZONE: 'Calles donde hay que ir despacio, como las de una escuela. Ponle un límite.',
  RISK: 'Lugar al que no conviene entrar sin avisar.',
  DEPOT: 'Patio, bodega o centro desde donde sale la flota.',
  OTHER: 'Cualquier otra zona.',
}

interface Props {
  valor: Proposito
  onCambio: (valor: Proposito) => void
  error?: string | undefined
}

/** Para qué sirve la geocerca, con su color, su icono y una explicación de cada opción. */
export function CampoProposito({ valor, onCambio, error }: Props) {
  return (
    <fieldset className="geo__propositos">
      <legend className="a-label">Propósito</legend>
      {(codigosDe('proposito') as Proposito[]).map((codigo) => (
        <label key={codigo} className="geo__proposito">
          <input
            type="radio"
            name="purpose"
            value={codigo}
            checked={valor === codigo}
            onChange={() => onCambio(codigo)}
          />
          <MarcaDeZona proposito={codigo} />
          <span className="geo__proposito-texto">
            <span>{entradaDe('proposito', codigo).etiqueta}</span>
            <span className="geo__proposito-ayuda">{PARA_QUE[codigo]}</span>
          </span>
        </label>
      ))}
      <p className="a-field__ayuda">El propósito no crea alertas por sí solo.</p>
      {error && (
        <p role="alert" className="a-field__error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
