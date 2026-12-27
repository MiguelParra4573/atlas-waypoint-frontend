import type { NombreIcono } from '../../../shared/ui/iconos'
import { enlaceNuevaReglaDeZona, RUTA_REGLAS } from '../alertas/reglaPedida'
import type { Geocerca } from './geocercasApi'

interface Oferta {
  titulo: string
  mensaje: string
  boton: string
  icono: NombreIcono
  destino: string
}

/**
 * Qué alerta acompaña a cada propósito, según lo que el sistema hace de verdad: solo la entrada a
 * una zona se crea por geocerca. La salida y la velocidad son reglas de fábrica que miran las zonas
 * de cada vehículo. Los demás propósitos no tienen ninguna.
 */
export function ofertaPara(geocerca: Geocerca): Oferta | null {
  const { id, name, purpose, speedLimitKmh, fleetWide } = geocerca
  const quienes = fleetWide ? 'toda la flota' : 'los vehículos que la tengan asignada'
  if (purpose === 'RISK') {
    return {
      titulo: '¿Avisar cuando entren?',
      mensaje: `Marcar «${name}» como zona de riesgo no genera alertas. Una regla de «Entrada a una zona» avisa cuando entra un vehículo de los tipos que elijas. No hace falta asignarle vehículos: si lo haces, «Salida de zona» la contará como zona permitida.`,
      boton: 'Crear regla',
      icono: 'crear',
      destino: enlaceNuevaReglaDeZona(id, name),
    }
  }
  if (purpose === 'DELIVERY') {
    return {
      titulo: 'Avisos de salida de zona',
      mensaje: `No hay que crear nada: la regla de fábrica «Salida de zona» avisa cuando un vehículo queda fuera de todas sus zonas. «${name}» cuenta para ${quienes}. Revisa que la regla esté activa.`,
      boton: 'Ver la regla',
      icono: 'revisar',
      destino: `${RUTA_REGLAS}?tipo=GEOFENCE_EXIT&origen=fabrica`,
    }
  }
  if (purpose === 'SLOW_ZONE') {
    return {
      titulo: 'Avisos de exceso de velocidad',
      mensaje:
        speedLimitKmh === null
          ? `«${name}» no tiene límite propio, así que dentro rige el general. Edítala y ponle uno: la regla de fábrica «Exceso de velocidad» lo aplicará a ${quienes}.`
          : `No hay que crear nada: la regla de fábrica «Exceso de velocidad» aplica los ${speedLimitKmh} km/h de «${name}» a ${quienes}. Revisa que esté activa.`,
      boton: 'Ver la regla',
      icono: 'revisar',
      destino: `${RUTA_REGLAS}?tipo=SPEEDING&origen=fabrica`,
    }
  }
  return null
}
