import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { esApiError } from '../../../shared/api/problem'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import {
  filtrarKilos,
  filtrarPlaca,
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarCapacidad,
  validarFechaIso,
  validarNombre,
  validarPlaca,
} from '../../../shared/validacion'
import { etiquetaEstadoVehiculo } from '../../../shared/ui/etiquetas'
import { FormModal } from '../../../shared/ui/FormModal'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { CLAVE_TIPOS_ACTIVOS, listarTiposActivos } from '../tipos/tiposApi'
import { useCrearVehiculo, useEditarVehiculo } from './vehiculosQueries'
import { transicionesDe, type EstadoVehiculo, type Vehiculo } from './vehiculosApi'

/** La fecha es opcional; el backend admite años de 2000 a 2100. */
function validarVigencia(fecha: string): string | null {
  if (fecha === '') return null
  const error = validarFechaIso(fecha, 'La vigencia')
  if (error) return error
  return fecha >= '2000-01-01' && fecha <= '2100-12-31'
    ? null
    : 'El año debe estar entre 2000 y 2100'
}

interface Props {
  /** `null` crea un vehículo nuevo; con un vehículo, edita ese. */
  vehiculo: Vehiculo | null
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

/** Alta y edición de un vehículo. Al editar, la placa solo se envía si cambió. */
export function VehiculoPanel({ vehiculo, onCerrar, onGuardado }: Props) {
  const crear = useCrearVehiculo()
  const editar = useEditarVehiculo()
  const [placa, setPlaca] = useState(vehiculo?.plate ?? '')
  const [tipo, setTipo] = useState(vehiculo?.type ?? '')
  const [capacidad, setCapacidad] = useState(vehiculo?.capacityKg?.toString() ?? '')
  const [estado, setEstado] = useState<EstadoVehiculo>(vehiculo?.status ?? 'IDLE')
  const exencion = vehiculo?.picoPlacaExemption ?? null
  const [exento, setExento] = useState(exencion !== null)
  const [motivo, setMotivo] = useState(exencion?.reason ?? '')
  const [vigencia, setVigencia] = useState(exencion?.validUntil ?? '')
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })

  const tiposConsulta = useQuery({ queryKey: CLAVE_TIPOS_ACTIVOS, queryFn: listarTiposActivos })
  const tipos = tiposConsulta.data ?? []
  const { nombreDe: nombreTipo } = useTiposDeVehiculo()
  // Al editar se conserva el tipo actual aunque esté de baja (el backend lo acepta).
  const actualFuera = tipo !== '' && !tipos.some((t) => t.code === tipo)

  const guardando = crear.isPending || editar.isPending
  const v = useErroresEnLinea(
    {
      plate: validarPlaca(placa),
      type: tipo === '' ? 'Elige un tipo' : null,
      capacityKg: capacidad.trim() === '' ? null : validarCapacidad(capacidad),
      'picoPlacaExemption.reason': exento ? validarNombre(motivo, 'El motivo') : null,
      'picoPlacaExemption.validUntil': exento ? validarVigencia(vigencia) : null,
    },
    errores.campos,
  )

  async function guardar() {
    const capacityKg = capacidad.trim() === '' ? null : Number(capacidad)
    const picoPlacaExemption = exento
      ? { reason: motivo.trim(), validUntil: vigencia || null }
      : null
    try {
      if (vehiculo) {
        const nueva = placa.trim()
        await editar.mutateAsync({
          vehiculo,
          datos: {
            ...(nueva !== vehiculo.plate && { plate: nueva }),
            type: tipo.trim(),
            capacityKg,
            picoPlacaExemption,
          },
          estado,
        })
        onGuardado(`Vehículo ${nueva} actualizado`)
      } else {
        await crear.mutateAsync({
          plate: placa.trim(),
          type: tipo.trim(),
          capacityKg,
          picoPlacaExemption,
        })
        onGuardado(`Vehículo ${placa.trim()} creado`)
      }
    } catch (e) {
      const resultado = erroresDeFormulario(e)
      // 409: la placa pertenece a otro vehículo; el backend no siempre informa el campo.
      if (esApiError(e) && e.status === 409 && !resultado.campos.plate) {
        setErrores({ campos: { plate: e.message }, general: null })
      } else {
        setErrores(resultado)
      }
    }
  }

  const estados = vehiculo ? [vehiculo.status, ...transicionesDe(vehiculo.status)] : []

  return (
    <FormModal
      abierto
      seccion="Flota · Vehículos"
      titulo={vehiculo ? `Editar ${vehiculo.plate}` : 'Nuevo vehículo'}
      onCerrar={onCerrar}
      onGuardar={() => void guardar()}
      guardando={guardando}
      guardarDeshabilitado={v.invalido}
      error={errores.general}
    >
      <div className="a-fila">
        <Field etiqueta="Placa" requerido ancho="corto" error={v.error('plate')}>
          {(p) => (
            <InputFiltrado
              {...p}
              value={placa}
              filtrar={filtrarPlaca}
              onValor={setPlaca}
              placeholder="ABC-1234"
              autoComplete="off"
              onBlur={() => v.tocar('plate')}
            />
          )}
        </Field>
        <Field etiqueta="Capacidad (kg)" ancho="corto" error={v.error('capacityKg')}>
          {(p) => (
            <InputFiltrado
              {...p}
              inputMode="numeric"
              value={capacidad}
              filtrar={filtrarKilos}
              onValor={setCapacidad}
              placeholder="1500"
              onBlur={() => v.tocar('capacityKg')}
            />
          )}
        </Field>
      </div>
      <Field etiqueta="Tipo" requerido ancho="medio" error={v.error('type')}>
        {(p) => (
          <Select
            {...p}
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            onBlur={() => v.tocar('type')}
          >
            <option value="">Elige un tipo</option>
            {actualFuera && <option value={tipo}>{nombreTipo(tipo)} (de baja)</option>}
            {tipos.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {vehiculo && (
        <Field
          etiqueta="Estado"
          ancho="medio"
          error={errores.campos.status}
          ayuda="Solo las transiciones que el backend permite. Para retirarlo use Dar de baja."
        >
          {(p) => (
            <Select
              {...p}
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoVehiculo)}
            >
              {estados.map((s) => (
                <option key={s} value={s}>
                  {etiquetaEstadoVehiculo(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <label className="a-casilla">
        <input type="checkbox" checked={exento} onChange={(e) => setExento(e.target.checked)} />
        Exento de pico y placa
      </label>
      {exento && (
        <>
          <Field
            etiqueta="Motivo"
            requerido
            error={v.error('picoPlacaExemption.reason')}
            contador={{ valor: motivo, maximo: LARGO_MAXIMO.nombre }}
          >
            {(p) => (
              <Input
                {...p}
                maxLength={LARGO_MAXIMO.nombre}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                onBlur={() => v.tocar('picoPlacaExemption.reason')}
                autoComplete="off"
              />
            )}
          </Field>
          <Field
            etiqueta="Vigente hasta"
            ancho="medio"
            error={v.error('picoPlacaExemption.validUntil')}
            ayuda="El vehículo queda exento hasta ese día inclusive; vacío, sin vencimiento."
          >
            {(p) => (
              <Input
                {...p}
                type="date"
                min="2000-01-01"
                max="2100-12-31"
                value={vigencia}
                onChange={(e) => setVigencia(e.target.value)}
                onBlur={() => v.tocar('picoPlacaExemption.validUntil')}
              />
            )}
          </Field>
        </>
      )}
    </FormModal>
  )
}
