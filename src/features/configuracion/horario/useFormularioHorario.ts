import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { useErroresEnLinea } from '../../../shared/validacion'
import { aBorrador, ubicarErrores, validarHorario, type Borrador } from './borrador'
import type { DatosHorario } from './horarioApi'

const SIN_ERRORES: { campos: Record<string, string>; general: string | null } = {
  campos: {},
  general: null,
}

/** Estado, validación y errores del servidor de un horario en edición. */
export function useFormularioHorario(inicial: DatosHorario) {
  const [borrador, setBorrador] = useState<Borrador>(() => aBorrador(inicial))
  const [servidor, setServidor] = useState(SIN_ERRORES)
  const locales = validarHorario(borrador)
  const v = useErroresEnLinea(locales, servidor.campos)
  return {
    borrador,
    v,
    /** Se muestra sin esperar a que se visite un campo. */
    errorDeConjunto: locales.reparto ?? null,
    errorDeDias: locales.days ?? servidor.campos.days,
    errorGeneral: servidor.general,
    cambiar: (cambio: Partial<Borrador>) => setBorrador((b) => ({ ...b, ...cambio })),
    reiniciar: (datos: DatosHorario) => {
      setBorrador(aBorrador(datos))
      setServidor(SIN_ERRORES)
    },
    limpiarErrores: () => setServidor(SIN_ERRORES),
    rechazar: (error: unknown, enviado: DatosHorario) => {
      const { campos, general } = erroresDeFormulario(error)
      const ubicados = ubicarErrores(campos, enviado)
      setServidor({ campos: ubicados.campos, general: general ?? ubicados.general })
    },
  }
}

export type FormularioHorarioEstado = ReturnType<typeof useFormularioHorario>
