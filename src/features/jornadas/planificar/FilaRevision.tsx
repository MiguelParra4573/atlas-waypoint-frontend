import { memo, useState } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { Field, Input } from '../../../shared/ui/Field'
import { CAMPOS, NOMBRE_CAMPO, type Campo } from './analizarPegado'
import type { Lugar } from './planificarApi'
import type { Fila } from './revision'

const INSIGNIA = {
  ERROR: { tono: 'is-er', texto: 'Con errores' },
  UNRESOLVED: { tono: 'is-wa', texto: 'Por ubicar' },
  OK: { tono: 'is-ok', texto: 'Lista' },
}

interface Props {
  fila: Fila
  onEditar: (id: number, campo: Campo, valor: string) => void
  /** `null` deshace la elección. */
  onElegir: (id: number, lugar: Lugar | null) => void
  onQuitar: (id: number) => void
}

/** Una fila de la lista: su resumen, los campos por corregir y dónde queda su dirección. */
export const FilaRevision = memo(function FilaRevision({
  fila,
  onEditar,
  onElegir,
  onQuitar,
}: Props) {
  const [abierta, setAbierta] = useState(false)
  const { id, valores: v, errores, lugar, candidatos } = fila
  const campos = abierta ? CAMPOS : fila.conError
  const insignia = INSIGNIA[fila.estado]
  const franja = (v.windowStart || v.windowEnd) && `${v.windowStart}–${v.windowEnd}`
  const resumen = [v.date, v.recipient, v.address, v.cargoKg && `${v.cargoKg} kg`, franja]

  return (
    <li className={`plan__fila a-card ${insignia.tono}`}>
      <div className="plan__cabeza">
        <h3 id={`fila-${id}`} tabIndex={-1}>
          <span className="muted">Fila {id}</span> {v.plate} · {v.code}
        </h3>
        <span className="a-badge">{insignia.texto}</span>
        {fila.sinRevisar && <span className="a-badge is-ne">Sin revisar</span>}
        <p className="plan__resumen muted">{resumen.filter(Boolean).join(' · ')}</p>
        <div className="plan__acciones">
          <Boton
            icono="editar"
            tamano="alto"
            aria-label={`Editar la fila ${id}`}
            aria-expanded={abierta}
            onClick={() => setAbierta((a) => !a)}
          >
            Editar
          </Boton>
          <Boton
            icono="eliminar"
            tamano="alto"
            aria-label={`Quitar la fila ${id}`}
            onClick={() => onQuitar(id)}
          >
            Quitar
          </Boton>
        </div>
      </div>

      {errores.general && <p role="alert">{errores.general}</p>}

      {campos.length > 0 && (
        <div className="plan__campos">
          {campos.map((campo) => (
            <div key={campo} className={`plan__campo plan__campo--${campo}`}>
              <Field etiqueta={NOMBRE_CAMPO[campo]} error={errores[campo]}>
                {(p) => (
                  <Input
                    {...p}
                    value={v[campo]}
                    autoComplete="off"
                    onChange={(e) => onEditar(id, campo, e.target.value)}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
      )}

      {/* F5: junto a estas opciones va «Marcar en el mapa»; el punto marcado entra por `onElegir`. */}
      {!lugar && candidatos.length > 0 && (
        <ul className="plan__lugares" aria-label={`Lugares posibles para la fila ${id}`}>
          {candidatos.map((c) => (
            <li key={`${c.lat},${c.lon},${c.text}`}>
              <Boton icono="usarPunto" className="plan__lugar" onClick={() => onElegir(id, c)}>
                {c.text}
              </Boton>
            </li>
          ))}
        </ul>
      )}
      {fila.elegido && lugar && (
        <p className="plan__ubicada">
          <span>Ubicada en: {lugar.text}</span>
          {candidatos.length > 0 && (
            <Boton
              icono="deshacer"
              tamano="sm"
              aria-label={`Cambiar el lugar de la fila ${id}`}
              onClick={() => onElegir(id, null)}
            >
              Cambiar
            </Boton>
          )}
        </p>
      )}
    </li>
  )
})
