import { esApiError } from '../../shared/api/problem'
import { Boton } from '../../shared/ui/Boton'
import { useToast } from '../../shared/ui/useToast'
import { useTienePermiso } from '../auth/sessionStore'
import { useReconocerAlerta } from './alertasQueries'
import { focoTrasReconocer } from './focoTrasReconocer'

interface Props {
  alerta: { id: string; status: string }
  /** Tipo y placa: dicen qué se reconoce a quien no ve alrededor del botón. */
  titulo: string
  placa: string
}

/** El botón Reconocer de una alerta, con su aviso si falla. Exige RECONOCER_ALERTAS. */
export function ReconocerAlerta({ alerta, titulo, placa }: Props) {
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const reconocer = useReconocerAlerta()
  const { avisar } = useToast()
  const yaReconocida = esApiError(reconocer.error) && reconocer.error.status === 409

  function alPulsar(boton: HTMLElement) {
    const enfocar = focoTrasReconocer(boton)
    reconocer.mutate(alerta.id, {
      onSuccess: () => {
        avisar('Alerta reconocida')
        enfocar()
      },
    })
  }

  return (
    <>
      {reconocer.isError && (
        <p role="alert">
          {yaReconocida ? 'La alerta ya fue reconocida.' : reconocer.error.message}
        </p>
      )}
      {puedeReconocer && alerta.status === 'ACTIVE' && (
        <Boton
          icono="confirmar"
          aria-label={`Reconocer ${titulo} de ${placa}`}
          disabled={reconocer.isPending}
          onClick={(e) => alPulsar(e.currentTarget)}
        >
          Reconocer
        </Boton>
      )}
    </>
  )
}
