import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Field, Input } from '../../../shared/ui/Field'
import { FormModal } from '../../../shared/ui/FormModal'
import {
  LARGO_MAXIMO,
  leerNumero,
  useErroresEnLinea,
  validarLatitud,
  validarLongitud,
  validarNombre,
  validarTexto,
} from '../../../shared/validacion'
import { CamposCoordenadas } from '../CamposCoordenadas'
import { BuscadorDeLugares } from '../lugares/BuscadorDeLugares'
import { useLugarElegido } from '../lugares/useLugarElegido'
import { MapaPuntos } from '../puntos-de-entrega/MapaPuntos'
import { CLAVE_CENTROS, crearCentro, editarCentro, type Centro } from './centrosApi'

interface Props {
  /** `null` crea un centro; con un centro, lo edita. */
  centro: Centro | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

const RADIO_MARCA = 100

export function CentroPanel({ centro, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [nombre, setNombre] = useState(centro?.name ?? '')
  const [direccion, setDireccion] = useState(centro?.address ?? '')
  const [lat, setLat] = useState(centro ? String(centro.lat) : '')
  const [lon, setLon] = useState(centro ? String(centro.lon) : '')
  const [buscado, setBuscado] = useLugarElegido()
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    {
      name: validarNombre(nombre, 'El nombre'),
      address:
        direccion.trim() === ''
          ? null
          : validarTexto(direccion, 'La dirección', LARGO_MAXIMO.direccion),
      lat: validarLatitud(lat),
      lon: validarLongitud(lon),
    },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const datos = {
        name: nombre.trim(),
        lat: leerNumero(lat) ?? 0,
        lon: leerNumero(lon) ?? 0,
        address: direccion.trim() === '' ? null : direccion.trim(),
      }
      return centro ? editarCentro(centro.id, datos) : crearCentro(datos)
    },
    onSuccess: async (c) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_CENTROS })
      onGuardado(`Centro "${c.name}" ${centro ? 'actualizado' : 'creado'}`)
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  function ponerPunto(la: number, lo: number) {
    setLat(la.toFixed(6))
    setLon(lo.toFixed(6))
  }

  const latN = leerNumero(lat)
  const lonN = leerNumero(lon)
  const elegido =
    latN !== null && lonN !== null ? { lat: latN, lon: lonN, radiusM: RADIO_MARCA } : null

  return (
    <FormModal
      abierto
      seccion="Zonas · Centros de distribución"
      titulo={centro ? 'Editar centro' : 'Nuevo centro de distribución'}
      textoGuardar={centro ? 'Guardar cambios' : 'Crear centro'}
      iconoGuardar={centro ? 'guardar' : 'crear'}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      <Field
        etiqueta="Nombre"
        requerido
        error={v.error('name')}
        contador={{ valor: nombre, maximo: LARGO_MAXIMO.nombre }}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={LARGO_MAXIMO.nombre}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onBlur={() => v.tocar('name')}
          />
        )}
      </Field>
      <Field
        etiqueta="Dirección"
        error={v.error('address')}
        contador={{ valor: direccion, maximo: LARGO_MAXIMO.direccion }}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={LARGO_MAXIMO.direccion}
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            onBlur={() => v.tocar('address')}
          />
        )}
      </Field>
      <p className="a-field__ayuda">Haz clic en el mapa para elegir la ubicación.</p>
      <BuscadorDeLugares elegido={buscado} alElegir={setBuscado} alUsarPunto={ponerPunto} />
      <MapaPuntos
        puntos={[]}
        elegido={elegido}
        onElegir={ponerPunto}
        centro={centro ? [centro.lat, centro.lon] : undefined}
        buscado={buscado}
        alto={240}
      />
      <CamposCoordenadas lat={lat} lon={lon} onLat={setLat} onLon={setLon} errores={v} />
    </FormModal>
  )
}
