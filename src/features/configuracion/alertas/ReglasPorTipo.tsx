import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { etiquetaSeveridad, etiquetaTipoAlerta, tonoSeveridad } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import { borrarReglaPropia, CLAVE_REGLAS, type ReglaAlerta } from './reglasApi'
import { useTiposDeVehiculo } from './useTiposDeVehiculo'

/** El umbral de una regla propia en una frase. */
function umbral(regla: ReglaAlerta): string {
  switch (regla.type) {
    case 'SPEEDING':
      return `Más de ${regla.limiteGlobalKmh} km/h · lecturas seguidas: ${regla.lecturasDeExceso}`
    case 'LONG_STOP':
      return `Detenido ${regla.paradaMinimaS} s o más`
    case 'NO_SIGNAL':
      return `Sin posición durante ${regla.sinSenalS} s`
    default:
      return '—'
  }
}

interface Props {
  reglas: ReglaAlerta[]
  onEditar: (regla: ReglaAlerta) => void
}

/** Reglas propias: cada una reemplaza a la general para sus tipos de vehículo. */
export function ReglasPorTipo({ reglas, onEditar }: Props) {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const { nombreDe } = useTiposDeVehiculo()
  const [aBorrar, setABorrar] = useState<ReglaAlerta | null>(null)

  const borrar = useMutation({
    mutationFn: (r: ReglaAlerta) => borrarReglaPropia(r.id ?? ''),
    onSuccess: async (_, r) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_REGLAS })
      avisar(`Regla «${r.name}» borrada`)
    },
    onError: (e) => avisar(erroresDeFormulario(e).general ?? 'No se pudo borrar la regla', 'error'),
    onSettled: () => setABorrar(null),
  })

  return (
    <div className="reglas-bloque">
      <h2 className="a-h2">Reglas por tipo de vehículo</h2>
      <p className="muted reglas-bloque__nota">
        Mientras está activa, una regla propia reemplaza a la general para sus tipos de vehículo. En
        velocidad manda el menor entre su límite y el de la geocerca.
      </p>
      {reglas.length === 0 ? (
        <p className="muted">
          No hay reglas propias. Crea una con «Nueva regla» cuando un tipo de vehículo necesite un
          umbral distinto del general; por ejemplo, motos a más de 60 km/h.
        </p>
      ) : (
        <div className="reglas">
          {reglas.map((r) => (
            <article key={r.id} className="a-card regla" aria-label={r.name ?? ''}>
              <header className="regla__cab">
                <h3 className="a-h2 regla__nombre">{r.name}</h3>
                <span className={`a-badge ${r.enabled ? 'is-ok' : 'is-ne'}`}>
                  {r.enabled ? 'Activa' : 'Inactiva'}
                </span>
              </header>
              <dl className="a-kv">
                <dt>Condición</dt>
                <dd>{etiquetaTipoAlerta(r.type)}</dd>
                <dt>Umbral</dt>
                <dd>{umbral(r)}</dd>
                <dt>Vehículos</dt>
                <dd>{r.vehicleTypes.map(nombreDe).join(', ')}</dd>
                <dt>Severidad</dt>
                <dd>
                  <span className={`a-badge is-${tonoSeveridad(r.severity)}`}>
                    {etiquetaSeveridad(r.severity)}
                  </span>
                </dd>
              </dl>
              <div className="cfgacciones">
                <button
                  type="button"
                  className="a-btn a-btn--secondary a-btn--alto"
                  aria-label={`Editar ${r.name}`}
                  onClick={() => onEditar(r)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="a-btn a-btn--secondary a-btn--alto"
                  aria-label={`Borrar ${r.name}`}
                  onClick={() => setABorrar(r)}
                >
                  Borrar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo="Borrar la regla"
        mensaje={`Se borrará «${aBorrar?.name ?? ''}» y para ${aBorrar?.vehicleTypes.map(nombreDe).join(', ') ?? ''} vuelve a regir la regla general.`}
        textoConfirmar="Borrar"
        peligro
        procesando={borrar.isPending}
        onConfirmar={() => aBorrar && borrar.mutate(aBorrar)}
        onCancelar={() => setABorrar(null)}
      />
    </div>
  )
}
