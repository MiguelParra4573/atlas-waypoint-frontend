import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import type { PaqueteDeParada } from '../types'

interface Props {
  /** El que se quiere quitar; `null` sin pregunta abierta. */
  paquete: PaqueteDeParada | null
  /** Sin paquetes no hay ruta: en vez de quitar, se ofrece cancelarla. */
  esElUltimo: boolean
  procesando: boolean
  onQuitar: (paquete: PaqueteDeParada) => void
  onCancelarJornada: () => void
  onCerrar: () => void
}

export function QuitarPaquete({
  paquete,
  esElUltimo,
  procesando,
  onQuitar,
  onCancelarJornada,
  onCerrar,
}: Props) {
  const comunes = {
    abierto: paquete !== null,
    textoCancelar: 'Volver',
    peligro: true,
    procesando,
    onCancelar: onCerrar,
  }
  return esElUltimo ? (
    <ConfirmDialog
      {...comunes}
      titulo="Es el único paquete"
      mensaje="Una ruta no puede quedar vacía: para quitarlo hay que cancelar la jornada."
      textoConfirmar="Cancelar la jornada"
      iconoConfirmar="darDeBaja"
      onConfirmar={onCancelarJornada}
    />
  ) : (
    <ConfirmDialog
      {...comunes}
      titulo="Quitar paquete"
      mensaje={paquete && `Se quita ${paquete.code}, para ${paquete.recipient}, de esta ruta.`}
      textoConfirmar="Quitar"
      iconoConfirmar="eliminar"
      onConfirmar={() => paquete && onQuitar(paquete)}
    />
  )
}
