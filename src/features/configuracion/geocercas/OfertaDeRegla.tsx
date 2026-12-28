import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { CLAVE_ZONAS } from '../alertas/useZonas'
import type { Geocerca } from './geocercasApi'
import { ofertaPara } from './ofertaPara'

interface Props {
  /** La recién guardada; `null` sin nada que ofrecer. */
  geocerca: Geocerca | null
  onCerrar: () => void
}

/** Tras guardar, lleva a la regla que corresponde al propósito. */
export function OfertaDeRegla({ geocerca, onCerrar }: Props) {
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const oferta = geocerca && ofertaPara(geocerca)
  return (
    <ConfirmDialog
      abierto={oferta !== null}
      titulo={oferta?.titulo ?? ''}
      mensaje={oferta?.mensaje ?? ''}
      textoConfirmar={oferta?.boton}
      textoCancelar="Ahora no"
      iconoConfirmar={oferta?.icono ?? 'confirmar'}
      onConfirmar={() => {
        if (!oferta) return
        // La lista guardada de zonas aún no tiene la nueva: mejor cargarla que darla por borrada.
        cliente.removeQueries({ queryKey: CLAVE_ZONAS })
        void navegar(oferta.destino)
      }}
      onCancelar={onCerrar}
    />
  )
}
