import { esApiError } from '../../shared/api/problem'
import { Boton } from '../../shared/ui/Boton'
import { useTienePermiso } from '../auth/sessionStore'
import { useReconocerAlerta } from './alertasQueries'

/** El botón Reconocer de una alerta, con su aviso si falla. Exige RECONOCER_ALERTAS. */
export function ReconocerAlerta({ alerta }: { alerta: { id: string; status: string } }) {
  const puedeReconocer = useTienePermiso('RECONOCER_ALERTAS')
  const reconocer = useReconocerAlerta()
  const yaReconocida = esApiError(reconocer.error) && reconocer.error.status === 409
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
          disabled={reconocer.isPending}
          onClick={() => reconocer.mutate(alerta.id)}
        >
          Reconocer
        </Boton>
      )}
    </>
  )
}
