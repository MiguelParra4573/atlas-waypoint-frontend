import { useEffect, useRef, useState, type ReactNode } from 'react'
import { textoFranjas, type FranjaPico } from '../../shared/picoYPlaca'
import { CONSULTA_ESTRECHA, useCoincide } from '../../shared/ui/medios'
import { colocarTarjeta, hayQueRecolocar } from './geometria'
import { useSeleccionStore, type Ancla } from './seleccionStore'
import { TarjetaVehiculo, type AlertasDeLaTorre } from './TarjetaVehiculo'

/** Coloca la tarjeta junto a su vehículo; en el celular es una hoja inferior. */
function Anclada({ id, children }: { id: string; children: ReactNode }) {
  const estrecha = useCoincide(CONSULTA_ESTRECHA)
  const ancla = useSeleccionStore((s) => (s.ancla?.id === id ? s.ancla : null))
  const [usada, setUsada] = useState<Ancla | null>(ancla)
  if (ancla !== usada && hayQueRecolocar(usada, ancla)) setUsada(ancla)

  if (estrecha) return <div className="tarjeta-flotante tarjeta-flotante--hoja">{children}</div>
  if (!usada) return <div className="tarjeta-flotante tarjeta-flotante--suelta">{children}</div>
  const { alinear, hueco, ...caja } = colocarTarjeta(usada)
  return (
    <div
      className="tarjeta-flotante"
      style={{ ...caja, justifyContent: alinear === 'fin' ? 'flex-end' : 'flex-start' }}
    >
      {hueco > 0 && <div className="tarjeta-flotante__hueco" style={{ flexBasis: hueco }} />}
      {children}
    </div>
  )
}

/**
 * Cierra la tarjeta y devuelve el foco a donde estaba al fijarla; si eso ya no existe (o no era
 * nada), a la lista.
 */
function cerrar() {
  const { origen, cerrar: soltar } = useSeleccionStore.getState()
  soltar()
  if (origen?.isConnected && origen !== document.body && !origen.closest('[inert]')) origen.focus()
  else document.querySelector<HTMLElement>('.flota__lista')?.focus({ preventScroll: true })
}

interface Props {
  restringidosHoy: ReadonlySet<string>
  franjasHoy: readonly FranjaPico[]
  torre: AlertasDeLaTorre
}

/** La tarjeta del vehículo señalado o fijado, sobre el mapa. */
export function TarjetaFlotante({ restringidosHoy, franjasHoy, torre }: Props) {
  const fijado = useSeleccionStore((s) => s.fijado)
  const previa = useSeleccionStore((s) => s.previa)
  const id = fijado?.id ?? previa
  const tarjeta = useRef<HTMLElement>(null)

  // Al fijarla, el foco entra en la tarjeta: así el teclado sigue donde está la información.
  useEffect(() => {
    if (!fijado) return
    tarjeta.current?.focus({ preventScroll: true })
    tarjeta.current?.querySelector('.tarjeta__foco')?.scrollIntoView?.({ block: 'nearest' })
  }, [fijado])

  useEffect(() => {
    if (!id) return
    function alTeclear(e: KeyboardEvent) {
      // El Escape de un menú abierto es suyo.
      const enMenu = e.target instanceof Element && e.target.closest('[role="menu"]')
      if (e.key === 'Escape' && !e.defaultPrevented && !enMenu) cerrar()
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [id])

  if (!id) return null
  return (
    <Anclada id={id}>
      <TarjetaVehiculo
        // La misma clave fijada o no: pulsar no vuelve a pedir el detalle.
        key={id}
        ref={tarjeta}
        id={id}
        fijada={fijado !== null}
        seleccionada={fijado?.alerta ?? null}
        picoHoy={restringidosHoy.has(id) ? textoFranjas(franjasHoy) : null}
        torre={torre}
        onCerrar={cerrar}
      />
    </Anclada>
  )
}
