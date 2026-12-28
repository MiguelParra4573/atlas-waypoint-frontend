import { useMutation, useQueryClient } from '@tanstack/react-query'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { useToast } from '../../../shared/ui/useToast'
import { CLAVE_AVISO_PICO } from '../../flota/picoYPlacaApi'
import { cambiosDeGeneral, cuerpoDePropia, datosDePico } from './cambios'
import type { Fila } from './filas'
import { CLAVE_PICO_CONFIG, guardarPicoYPlaca } from './picoYPlacaApi'
import { borrarReglaPropia, CLAVE_REGLAS, editarReglaPropia, guardarRegla } from './reglasApi'

function mensajeDeFallo(error: unknown, porDefecto: string) {
  const { campos, general } = erroresDeFormulario(error)
  return general ?? (Object.values(campos).join('. ') || porDefecto)
}

function guardarEstado({ origen }: Fila, enabled: boolean): Promise<unknown> {
  if (origen.clase === 'pico') return guardarPicoYPlaca(datosDePico(origen.config, enabled))
  const { regla } = origen
  return origen.clase === 'general'
    ? guardarRegla(regla.type, cambiosDeGeneral(regla, enabled))
    : editarReglaPropia(regla.id ?? '', cuerpoDePropia(regla, enabled))
}

/** Lo que acaba de hacerse y puede sacar la fila de la tabla. */
export type Retirada = 'eliminada' | 'desactivada' | null

/** Encender, apagar y eliminar una regla desde su fila. */
export function useAccionesDeRegla(alTerminar: (retirada: Retirada) => void) {
  const cliente = useQueryClient()
  const { avisar } = useToast()

  const refrescar = (claves: readonly (readonly string[])[]) =>
    Promise.all(claves.map((queryKey) => cliente.invalidateQueries({ queryKey })))

  const cambiarEstado = useMutation({
    mutationFn: ({ fila, activa }: { fila: Fila; activa: boolean }) => guardarEstado(fila, activa),
    onSuccess: async (_, { fila, activa }) => {
      await refrescar(
        fila.origen.clase === 'pico'
          ? [CLAVE_PICO_CONFIG, CLAVE_REGLAS, CLAVE_AVISO_PICO]
          : [CLAVE_REGLAS],
      )
      avisar(
        fila.origen.clase === 'pico'
          ? `Pico y placa ${activa ? 'activado' : 'desactivado'}`
          : `Regla «${fila.nombre}» ${activa ? 'activada' : 'desactivada'}`,
      )
    },
    onError: (e) => avisar(mensajeDeFallo(e, 'No se pudo cambiar el estado'), 'error'),
    onSettled: (_, error, { activa }) => alTerminar(!error && !activa ? 'desactivada' : null),
  })

  const eliminar = useMutation({
    mutationFn: (fila: Fila) =>
      borrarReglaPropia(fila.origen.clase === 'propia' ? (fila.origen.regla.id ?? '') : ''),
    onSuccess: async (_, fila) => {
      await refrescar([CLAVE_REGLAS])
      avisar(`Regla «${fila.nombre}» eliminada`)
    },
    onError: (e) => avisar(mensajeDeFallo(e, 'No se pudo eliminar la regla'), 'error'),
    onSettled: (_, error) => alTerminar(error ? null : 'eliminada'),
  })

  return { cambiarEstado, eliminar }
}
