import { Link } from 'react-router'
import { Field, Select } from '../../../shared/ui/Field'
import type { ErroresEnLinea } from '../../../shared/validacion'
import { avisoZonaDeRegla, useZonas, zonaElegida } from './useZonas'

interface Props {
  zonaId: string
  onCambio: (zonaId: string) => void
  errores: ErroresEnLinea
  /** La zona no sirve, pero se puede guardar si la regla queda apagada. */
  admiteApagada: boolean
}

/** La geocerca de una regla de entrada a una zona: solo se puede elegir una activa. */
export function CamposZona({ zonaId, onCambio, errores, admiteApagada }: Props) {
  const { zonas, cargando, aviso } = useZonas()
  const { zona, problema } = zonaElegida(zonaId || null, zonas)
  const avisoDeZona = problema
    ? `${avisoZonaDeRegla(zona)}${admiteApagada ? ' Para guardar sin cambiar de zona, desactiva la regla.' : ''}`
    : undefined
  const error = errores.error('geofenceId') ?? avisoDeZona

  if (aviso) {
    return (
      <div>
        <p className="a-label">Zona</p>
        <p>{zonaId ? 'Hay una zona elegida.' : 'Sin zona elegida.'}</p>
        <p role="status" className="a-field__ayuda">
          {zonaId
            ? aviso
            : 'No se puede consultar la lista de zonas, así que ahora no puedes elegir una.'}
        </p>
        {errores.error('geofenceId') && (
          <p role="alert" className="a-field__error">
            {errores.error('geofenceId')}
          </p>
        )}
      </div>
    )
  }

  const activas = (zonas ?? []).filter((z) => z.active)
  return (
    <div>
      <Field etiqueta="Zona" requerido ancho="medio" error={error}>
        {(p) => (
          <Select
            {...p}
            value={zonaId}
            disabled={cargando}
            onChange={(e) => onCambio(e.target.value)}
            onBlur={() => errores.tocar('geofenceId')}
          >
            <option value="">{cargando ? 'Cargando zonas…' : 'Elige una zona'}</option>
            {zonaId && !zona && !cargando && <option value={zonaId}>Zona que ya no existe</option>}
            {zona && !zona.active && <option value={zona.id}>{zona.name} (inactiva)</option>}
            {activas.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {zonas && activas.length === 0 && (
        <p className="a-field__ayuda">
          No hay zonas activas.{' '}
          <Link to="/configuracion/geocercas" className="regla__enlace">
            Crea o reactiva una en Geocercas
          </Link>
          .
        </p>
      )}
    </div>
  )
}
