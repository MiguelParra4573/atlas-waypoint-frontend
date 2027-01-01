import { describe, expect, it } from 'vitest'
import casos from './casos.json'
import {
  validarCedula,
  validarCelular,
  validarCodigoRol,
  validarCorreo,
  validarImei,
  validarLatitud,
  validarLongitud,
  validarNombrePersona,
  validarPlaca,
} from './index'

const REGLAS: Record<keyof typeof casos, (valor: string) => string | null> = {
  placa: validarPlaca,
  cedula: validarCedula,
  imei: validarImei,
  latitud: validarLatitud,
  longitud: validarLongitud,
  correo: validarCorreo,
  nombrePersona: validarNombrePersona,
  celular: validarCelular,
  codigoRol: validarCodigoRol,
}

/**
 * `casos.json` es idéntico a `src/test/resources/validacion/casos.json` del backend, que corre la
 * misma tabla. Un caso nuevo se agrega en los dos; si no coinciden, manda el backend (ficha T02).
 */
describe.each(Object.entries(REGLAS))('casos compartidos: %s', (campo, validar) => {
  const { validos, invalidos } = casos[campo as keyof typeof casos]
  it.each(validos)('acepta «%s»', (valor) => expect(validar(valor)).toBeNull())
  it.each(invalidos)('rechaza «%s»', (valor) => expect(validar(valor)).not.toBeNull())
})
