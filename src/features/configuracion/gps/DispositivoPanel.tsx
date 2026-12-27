import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { FormModal } from '../../../shared/ui/FormModal'
import {
  filtrarImei,
  generarImei,
  LARGO_MAXIMO,
  normalizarImei,
  useErroresEnLinea,
  validarImei,
  validarTexto,
} from '../../../shared/validacion'
import { CLAVE_GPS, crearDispositivo, editarDispositivo, type Dispositivo } from './gpsApi'
import { Boton } from '../../../shared/ui/Boton'

interface Props {
  /** `null` crea un dispositivo; con uno, lo edita. */
  dispositivo: Dispositivo | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

const MODELO_CELULAR = 'Celular (Traccar Client)'

export function DispositivoPanel({ dispositivo, onCerrar, onGuardado }: Props) {
  const cliente = useQueryClient()
  const [imei, setImei] = useState(dispositivo?.imei ?? '')
  const [modelo, setModelo] = useState(dispositivo?.model ?? '')
  const [tipo, setTipo] = useState<'hardware' | 'celular'>('hardware')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const v = useErroresEnLinea(
    { imei: validarImei(imei), model: validarTexto(modelo, 'El modelo', LARGO_MAXIMO.modelo) },
    errores.campos,
  )

  const guardar = useMutation({
    mutationFn: () => {
      const datos = { imei: normalizarImei(imei), model: modelo.trim() }
      return dispositivo ? editarDispositivo(dispositivo.id, datos) : crearDispositivo(datos)
    },
    onSuccess: async (d) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_GPS })
      onGuardado(`Dispositivo ${d.imei} ${dispositivo ? 'actualizado' : 'creado'}`)
    },
    onError: (e) => {
      const r = erroresDeFormulario(e)
      // 409: IMEI repetido.
      if (esApiError(e) && e.status === 409 && Object.keys(r.campos).length === 0) {
        setErrores({ campos: { imei: e.message }, general: null })
      } else {
        setErrores(r)
      }
    },
  })

  return (
    <FormModal
      abierto
      seccion="Flota · Dispositivos GPS"
      titulo={dispositivo ? `Editar ${dispositivo.imei}` : 'Nuevo dispositivo GPS'}
      textoGuardar={dispositivo ? 'Guardar cambios' : 'Crear dispositivo'}
      iconoGuardar={dispositivo ? 'guardar' : 'crear'}
      guardando={guardar.isPending}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
      onCerrar={onCerrar}
      onGuardar={() => {
        setErrores({ campos: {}, general: null })
        guardar.mutate()
      }}
    >
      {!dispositivo && (
        <Field etiqueta="Tipo de dispositivo" ancho="medio">
          {(p) => (
            <Select
              {...p}
              value={tipo}
              onChange={(e) => {
                const nuevo = e.target.value === 'celular' ? 'celular' : 'hardware'
                setTipo(nuevo)
                if (nuevo === 'celular' && modelo.trim() === '') setModelo(MODELO_CELULAR)
              }}
            >
              <option value="hardware">GPS de hardware</option>
              <option value="celular">Celular</option>
            </Select>
          )}
        </Field>
      )}
      <Field
        etiqueta="IMEI"
        requerido
        ancho="medio"
        error={v.error('imei')}
        ayuda="15 dígitos. Al pegar se quitan espacios y guiones."
      >
        {(p) => (
          <InputFiltrado
            {...p}
            inputMode="numeric"
            value={imei}
            filtrar={filtrarImei}
            onValor={setImei}
            placeholder="490154203237518"
            autoComplete="off"
            onBlur={() => v.tocar('imei')}
          />
        )}
      </Field>
      {!dispositivo && tipo === 'celular' && (
        <Boton
          icono="crear"
          tamano="sm"
          onClick={() => {
            setImei(generarImei())
            if (modelo.trim() === '') setModelo(MODELO_CELULAR)
          }}
        >
          Generar identificador
        </Boton>
      )}
      <Field
        etiqueta="Modelo"
        requerido
        error={v.error('model')}
        contador={{ valor: modelo, maximo: LARGO_MAXIMO.modelo }}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={LARGO_MAXIMO.modelo}
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            onBlur={() => v.tocar('model')}
          />
        )}
      </Field>
    </FormModal>
  )
}
