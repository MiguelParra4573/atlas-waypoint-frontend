import { Field } from '../../shared/ui/Field'
import { InputFiltrado } from '../../shared/ui/InputFiltrado'
import { filtrarCoordenada, type ErroresEnLinea } from '../../shared/validacion'

interface Props {
  lat: string
  lon: string
  onLat: (valor: string) => void
  onLon: (valor: string) => void
  /** Errores del formulario, con las claves `lat` y `lon`. */
  errores: ErroresEnLinea
}

/** Latitud y longitud en pareja, para elegirlas en el mapa o escribirlas a mano. */
export function CamposCoordenadas({ lat, lon, onLat, onLon, errores }: Props) {
  return (
    <div className="a-fila">
      <Field etiqueta="Latitud" requerido ancho="medio" error={errores.error('lat')}>
        {(p) => (
          <InputFiltrado
            {...p}
            value={lat}
            filtrar={filtrarCoordenada}
            onValor={onLat}
            placeholder="-0.180653"
            autoComplete="off"
            onBlur={() => errores.tocar('lat')}
          />
        )}
      </Field>
      <Field etiqueta="Longitud" requerido ancho="medio" error={errores.error('lon')}>
        {(p) => (
          <InputFiltrado
            {...p}
            value={lon}
            filtrar={filtrarCoordenada}
            onValor={onLon}
            placeholder="-78.467838"
            autoComplete="off"
            onBlur={() => errores.tocar('lon')}
          />
        )}
      </Field>
    </div>
  )
}
