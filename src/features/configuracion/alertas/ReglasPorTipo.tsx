import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { etiquetaSeveridad, etiquetaTipoAlerta, tonoSeveridad } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import { resumenFueraDeHorario, resumenZona } from './horario'
import { borrarReglaPropia, CLAVE_REGLAS, type ReglaAlerta } from './reglasApi'
import { useTiposDeVehiculo } from './useTiposDeVehiculo'
import { avisoZonaDeRegla, useZonas, zonaElegida } from './useZonas'
import { Boton } from '../../../shared/ui/Boton'

/** Las que reemplazan a la general para sus tipos; las demás se suman. */
const reemplazaAGeneral = (regla: ReglaAlerta) =>
  regla.type !== 'ZONE_ENTRY' && regla.type !== 'OFF_HOURS'

/** El umbral de una regla propia en una frase. */
function umbral(regla: ReglaAlerta, zona: string): string {
  switch (regla.type) {
    case 'SPEEDING':
      return `Más de ${regla.limiteGlobalKmh} km/h · lecturas seguidas: ${regla.lecturasDeExceso}`
    case 'LONG_STOP':
      return `Detenido ${regla.paradaMinimaS} s o más`
    case 'NO_SIGNAL':
      return `Sin posición durante ${regla.sinSenalS} s`
    case 'ZONE_ENTRY':
      return resumenZona(zona, regla.horario)
    case 'OFF_HOURS':
      return regla.horario ? resumenFueraDeHorario(regla.horario) : '—'
    default:
      return '—'
  }
}

interface Props {
  reglas: ReglaAlerta[]
  onEditar: (regla: ReglaAlerta) => void
}

/** Reglas propias de la empresa, por tipo de vehículo. */
export function ReglasPorTipo({ reglas, onEditar }: Props) {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const { nombreDe } = useTiposDeVehiculo()
  const [aBorrar, setABorrar] = useState<ReglaAlerta | null>(null)
  const { zonas } = useZonas()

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
        velocidad manda el menor entre su límite y el de la geocerca. Las de entrada a una zona y
        fuera de horario no reemplazan a ninguna: se suman, y puedes tener varias.
      </p>
      {reglas.length === 0 ? (
        <p className="muted">
          No hay reglas propias. Crea una con «Nueva regla» cuando un tipo de vehículo necesite un
          umbral distinto del general; por ejemplo, motos a más de 60 km/h.
        </p>
      ) : (
        <div className="reglas">
          {reglas.map((r) => {
            const { zona, problema } = zonaElegida(
              r.type === 'ZONE_ENTRY' ? (r.geofenceId ?? null) : null,
              zonas,
            )
            return (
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
                  <dt>{reemplazaAGeneral(r) ? 'Umbral' : 'Avisa'}</dt>
                  <dd>{umbral(r, zona?.name ?? 'la zona elegida')}</dd>
                  <dt>Vehículos</dt>
                  <dd>{r.vehicleTypes.map(nombreDe).join(', ')}</dd>
                  <dt>Severidad</dt>
                  <dd>
                    <span className={`a-badge is-${tonoSeveridad(r.severity)}`}>
                      {etiquetaSeveridad(r.severity)}
                    </span>
                  </dd>
                </dl>
                {problema && <p className="pico-aviso is-wa">{avisoZonaDeRegla(zona)}</p>}
                <div className="cfgacciones">
                  <Boton
                    icono="editar"
                    tamano="alto"
                    aria-label={`Editar ${r.name}`}
                    onClick={() => onEditar(r)}
                  >
                    Editar
                  </Boton>
                  <Boton
                    icono="eliminar"
                    tamano="alto"
                    aria-label={`Borrar ${r.name}`}
                    onClick={() => setABorrar(r)}
                  >
                    Borrar
                  </Boton>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo="Borrar la regla"
        mensaje={
          aBorrar && !reemplazaAGeneral(aBorrar)
            ? `Se borrará «${aBorrar.name}» y dejará de avisar. Sus alertas abiertas se cerrarán; el historial se conserva.`
            : `Se borrará «${aBorrar?.name ?? ''}» y para ${aBorrar?.vehicleTypes.map(nombreDe).join(', ') ?? ''} vuelve a regir la regla general.`
        }
        textoConfirmar="Borrar"
        iconoConfirmar="eliminar"
        peligro
        procesando={borrar.isPending}
        onConfirmar={() => aBorrar && borrar.mutate(aBorrar)}
        onCancelar={() => setABorrar(null)}
      />
    </div>
  )
}
