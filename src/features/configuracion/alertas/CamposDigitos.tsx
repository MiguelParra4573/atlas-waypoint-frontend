import { DIAS, NOMBRE_DIA, type DatosPicoYPlaca, type DiaPico } from './picoYPlacaApi'

const DIGITOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

interface Props {
  valor: DatosPicoYPlaca['digitsByDay']
  onCambio: (valor: DatosPicoYPlaca['digitsByDay']) => void
  error: string | undefined
}

/** Tabla de días por dígitos: cada casilla es un botón que se marca y desmarca. */
export function CamposDigitos({ valor, onCambio, error }: Props) {
  function alternar(dia: DiaPico, digito: number) {
    const actuales = valor[dia] ?? []
    const nuevos = actuales.includes(digito)
      ? actuales.filter((d) => d !== digito)
      : [...actuales, digito].toSorted((a, b) => a - b)
    onCambio({ ...valor, [dia]: nuevos })
  }

  return (
    <fieldset className="regla__tipos">
      <legend className="a-label">Dígitos de placa por día</legend>
      <p className="a-field__ayuda">
        Marca en qué dígito termina la placa que no puede circular. Un día sin marcas no tiene
        restricción.
      </p>
      {DIAS.map((dia) => (
        <div key={dia} role="group" aria-label={NOMBRE_DIA[dia]} className="pico-dia">
          <span aria-hidden="true">{NOMBRE_DIA[dia]}</span>
          <div className="pico-dia__digitos">
            {DIGITOS.map((d) => (
              <button
                key={d}
                type="button"
                className="pico-digito num"
                aria-label={`${NOMBRE_DIA[dia]}, dígito ${d}`}
                aria-pressed={valor[dia]?.includes(d) ?? false}
                onClick={() => alternar(dia, d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      ))}
      {error && (
        <p role="alert" className="a-field__error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
