import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { leerDecimal } from '../../../shared/cargaTabular/cargaTabular'
import { Boton } from '../../../shared/ui/Boton'
import { Field, Input } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import { MarcarEnMapa } from '../planificar/MarcarEnMapa'
import type { Lugar } from '../planificar/planificarApi'
import type { Jornada } from '../types'
import { agregarPaquete, type PaqueteNuevo } from './jornadaApi'
import type { Cambio } from './useCambios'

interface Props {
  jornada: Jornada
  hacer: (cambio: Cambio) => Promise<Jornada>
  onAgregado: (codigo: string) => void
  onCerrar: () => void
}

const CAMPOS = [
  { campo: 'code', etiqueta: 'Código', maximo: 60, requerido: true },
  { campo: 'recipient', etiqueta: 'Destinatario', maximo: 150, requerido: true },
  { campo: 'address', etiqueta: 'Dirección', maximo: 200, requerido: true },
  { campo: 'cargoKg', etiqueta: 'Peso (kg)', requerido: true },
  { campo: 'windowStart', etiqueta: 'Desde', tipo: 'time' },
  { campo: 'windowEnd', etiqueta: 'Hasta', tipo: 'time' },
] as const

type Campo = (typeof CAMPOS)[number]['campo']

const VACIO: Record<Campo, string> = {
  code: '',
  recipient: '',
  address: '',
  cargoKg: '',
  windowStart: '',
  windowEnd: '',
}

function aEnviar(v: Record<Campo, string>, punto: Lugar | null): PaqueteNuevo {
  return {
    code: v.code.trim(),
    recipient: v.recipient.trim(),
    address: v.address.trim(),
    // Lo que no se entiende va tal cual: el servidor lo señala en su campo.
    cargoKg: leerDecimal(v.cargoKg) ?? v.cargoKg.trim(),
    ...(v.windowStart && { windowStart: v.windowStart }),
    ...(v.windowEnd && { windowEnd: v.windowEnd }),
    ...(punto && { lat: punto.lat, lon: punto.lon }),
  }
}

/** Un paquete más para la ruta, con los campos de una fila de la lista. */
export function AgregarPaquete({ jornada: j, hacer, onAgregado, onCerrar }: Props) {
  const [valores, setValores] = useState(VACIO)
  /** El punto marcado en el mapa; vale solo para la dirección con la que se marcó. */
  const [punto, setPunto] = useState<Lugar | null>(null)
  const [marcando, setMarcando] = useState(false)
  const envio = useMutation({
    mutationFn: (paquete: PaqueteNuevo) =>
      hacer((version) => agregarPaquete(j.id, version, paquete)),
    onSuccess: (_, paquete) => onAgregado(paquete.code),
  })
  const errores = envio.error ? erroresDeFormulario(envio.error) : null
  const campos = errores?.campos ?? {}
  const sinUbicar = campos.address ?? campos.lat ?? campos.lon
  // Lo que el servidor diga de un campo que esta ventana no tiene, se dice abajo.
  const sueltos = Object.entries(campos)
    .filter(([campo]) => !(campo in VACIO))
    .map(([, mensaje]) => mensaje)
  const general = [errores?.general, ...sueltos].filter(Boolean).join('. ')

  if (marcando) {
    return (
      <MarcarEnMapa
        seccion={`Jornadas · ${j.vehicle.plate}`}
        fila={{ valores, lugar: punto, candidatos: [] }}
        paquetes={1}
        onCerrar={() => setMarcando(false)}
        onConfirmar={(lugar) => {
          setPunto(lugar)
          setMarcando(false)
          envio.reset()
        }}
      />
    )
  }

  return (
    <FormModal
      abierto
      seccion={`Jornadas · ${j.vehicle.plate}`}
      titulo="Agregar paquete"
      textoGuardar="Agregar"
      iconoGuardar="crear"
      guardando={envio.isPending}
      // Cerrar a medias perdería los errores; la petición tiene tope de tiempo.
      bloqueado={envio.isPending}
      error={general || null}
      onCerrar={onCerrar}
      onGuardar={() => envio.mutate(aEnviar(valores, punto))}
    >
      <div className="jornada__campos">
        {CAMPOS.map((c) => (
          <Field
            key={c.campo}
            etiqueta={c.etiqueta}
            error={campos[c.campo]}
            requerido={'requerido' in c}
            ancho={c.campo === 'cargoKg' || 'tipo' in c ? 'corto' : undefined}
          >
            {(p) => (
              <Input
                {...p}
                type={'tipo' in c ? c.tipo : 'text'}
                inputMode={c.campo === 'cargoKg' ? 'numeric' : undefined}
                maxLength={'maximo' in c ? c.maximo : undefined}
                autoComplete="off"
                value={valores[c.campo]}
                onChange={(e) => {
                  setValores((v) => ({ ...v, [c.campo]: e.target.value }))
                  if (c.campo === 'address') setPunto(null)
                }}
              />
            )}
          </Field>
        ))}
      </div>
      <p className="a-field__ayuda">Sin franja vale el horario del día.</p>
      {punto && <p>Punto marcado en el mapa.</p>}
      {(sinUbicar || punto) && valores.address.trim() !== '' && (
        <Boton icono="verEnMapa" tamano="alto" onClick={() => setMarcando(true)}>
          {punto ? 'Cambiar el punto' : 'Marcar en el mapa'}
        </Boton>
      )}
    </FormModal>
  )
}
