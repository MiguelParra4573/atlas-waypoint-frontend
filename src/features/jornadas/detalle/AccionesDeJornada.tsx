import { useState } from 'react'
import { duracionEnMinutos, horaCorta } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { diaLargo } from '../dias'
import type { Jornada } from '../types'
import type { Paso } from './jornadaApi'
import { ID_PROBLEMAS } from './ProblemasDeJornada'
import type { Acciones } from './reglas'

interface Props {
  jornada: Jornada
  acciones: Acciones
  /** Algún problema no deja confirmar; el bloque de problemas dice cuál. */
  impedida: boolean
  /** Hay un cambio sin terminar: por ahora no se pide otro. */
  ocupado: boolean
  /** Falso si el cambio de vehículo ya se ofrece junto a su problema. */
  conVehiculo: boolean
  onPaso: (paso: Paso) => Promise<unknown>
  onCambiarVehiculo: () => void
}

export function AccionesDeJornada({
  jornada: j,
  acciones,
  impedida,
  ocupado,
  conVehiculo,
  onPaso,
  onCambiarVehiculo,
}: Props) {
  const [preguntando, setPreguntando] = useState<'confirm' | 'cancel' | null>(null)
  const exceso = j.route.overtimeMinutes

  const dar = async (paso: Paso) => {
    await onPaso(paso)
    setPreguntando(null)
  }

  return (
    <>
      {acciones.confirmar && (
        <Boton
          icono="confirmar"
          variante="primaria"
          tamano="alto"
          disabled={ocupado || impedida}
          aria-describedby={impedida ? ID_PROBLEMAS : undefined}
          onClick={() => (exceso > 0 ? setPreguntando('confirm') : void dar('confirm'))}
        >
          Confirmar
        </Boton>
      )}
      {acciones.reabrir && (
        <Boton icono="editar" tamano="alto" disabled={ocupado} onClick={() => void dar('reopen')}>
          Reabrir para corregir
        </Boton>
      )}
      {acciones.cambiarVehiculo && conVehiculo && (
        <Boton icono="asignar" tamano="alto" disabled={ocupado} onClick={onCambiarVehiculo}>
          Cambiar vehículo
        </Boton>
      )}
      {acciones.cancelar && (
        <Boton
          icono="darDeBaja"
          tamano="alto"
          disabled={ocupado}
          onClick={() => setPreguntando('cancel')}
        >
          Cancelar jornada
        </Boton>
      )}
      <ConfirmDialog
        abierto={preguntando === 'confirm'}
        titulo="Confirmar con regreso tarde"
        mensaje={`El regreso previsto se pasa ${duracionEnMinutos(exceso)} de las ${horaCorta(j.returnLimitAt)}. ¿Confirmar así?`}
        textoCancelar="Volver"
        procesando={ocupado}
        onConfirmar={() => void dar('confirm')}
        onCancelar={() => setPreguntando(null)}
      />
      <ConfirmDialog
        abierto={preguntando === 'cancel'}
        titulo="Cancelar jornada"
        mensaje={`Se cancela la ruta de ${j.vehicle.plate} del ${diaLargo(j.date)}.`}
        textoCancelar="Volver"
        textoConfirmar="Cancelar la jornada"
        iconoConfirmar="darDeBaja"
        peligro
        procesando={ocupado}
        onConfirmar={() => void dar('cancel')}
        onCancelar={() => setPreguntando(null)}
      />
    </>
  )
}
