import { useRef, useState } from 'react'
import { Boton } from '../../../shared/ui/Boton'
import { useToast } from '../../../shared/ui/useToast'
import type { Jornada, PaqueteDeParada } from '../types'
import { AgregarPaquete } from './AgregarPaquete'
import { quitarPaquete } from './jornadaApi'
import { ListaDeParadas } from './ListaDeParadas'
import { QuitarPaquete } from './QuitarPaquete'
import { totalDePaquetes } from './reglas'
import type { Cambio } from './useCambios'
import { useEjecutar } from './useEjecutar'

interface Props {
  jornada: Jornada
  /** En el orden pedido, que puede no estar guardado todavía. */
  paradas: Jornada['stops']
  editable: boolean
  elegida: string | null
  onElegir: (id: string) => void
  onReordenar: (ids: string[]) => void
  recalculando: boolean
  /** Hay un cambio en camino, sea o no el orden. */
  guardando: boolean
  hacer: (cambio: Cambio) => Promise<Jornada>
  onCancelarJornada: () => Promise<unknown>
}

/** La lista de paradas con lo que se les puede hacer: ordenar, sumar y quitar paquetes. */
export function PanelDeParadas({
  jornada: j,
  paradas,
  editable,
  elegida,
  onElegir,
  onReordenar,
  recalculando,
  guardando,
  hacer,
  onCancelarJornada,
}: Props) {
  const { avisar } = useToast()
  const ejecutar = useEjecutar(hacer)
  const ocupado = guardando || recalculando
  const titulo = useRef<HTMLHeadingElement>(null)
  const [agregando, setAgregando] = useState(false)
  /** Si era el único se decide al preguntar: al quitar otro, la pregunta no debe cambiar. */
  const [quitando, setQuitando] = useState<{
    paquete: PaqueteDeParada
    esElUltimo: boolean
  } | null>(null)

  const quitar = async (paquete: PaqueteDeParada) => {
    const nueva = await ejecutar(
      (version) => quitarPaquete(j.id, version, paquete.deliveryId),
      `Quitamos ${paquete.code}`,
    )
    setQuitando(null)
    // La fila desaparece con el botón que tenía el foco.
    if (nueva) titulo.current?.focus()
  }

  return (
    <section className="jornada__lado" aria-label="Paradas">
      <div className="jornada__titulo">
        <h2 ref={titulo} tabIndex={-1} className="a-h2">
          Paradas
        </h2>
        {editable && (
          <Boton icono="crear" tamano="alto" disabled={ocupado} onClick={() => setAgregando(true)}>
            Agregar paquete
          </Boton>
        )}
      </div>
      {editable && <p className="muted">El orden es una sugerencia: puedes cambiarlo.</p>}
      <ListaDeParadas
        paradas={paradas}
        elegida={elegida}
        recalculando={recalculando}
        onElegir={onElegir}
        onReordenar={editable ? onReordenar : undefined}
        // Mientras viaja el orden se puede seguir moviendo; con otro cambio, no.
        ocupada={guardando && !recalculando}
        onQuitar={
          editable
            ? (paquete) => setQuitando({ paquete, esElUltimo: totalDePaquetes(j.stops) === 1 })
            : undefined
        }
        sinQuitar={ocupado}
      />
      {agregando && (
        <AgregarPaquete
          jornada={j}
          hacer={hacer}
          onCerrar={() => setAgregando(false)}
          onAgregado={(codigo) => {
            setAgregando(false)
            avisar(`Agregamos ${codigo}`)
          }}
        />
      )}
      <QuitarPaquete
        paquete={quitando?.paquete ?? null}
        esElUltimo={quitando?.esElUltimo ?? false}
        procesando={ocupado}
        onQuitar={(paquete) => void quitar(paquete)}
        onCancelarJornada={() => void onCancelarJornada().then(() => setQuitando(null))}
        onCerrar={() => setQuitando(null)}
      />
    </section>
  )
}
