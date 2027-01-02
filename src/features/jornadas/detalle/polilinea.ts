export type Punto = [lat: number, lon: number]

/** Los 5 decimales del formato. */
const FACTOR = 1e5

/** Decodifica una polilínea de Google (5 decimales). Un final cortado se descarta. */
export function decodificarPolilinea(texto: string): Punto[] {
  const puntos: Punto[] = []
  let posicion = 0
  let lat = 0
  let lon = 0

  /** La siguiente diferencia: trozos de 5 bits, el menos significativo primero. */
  const leer = (): number | null => {
    let valor = 0
    let desplazamiento = 0
    let trozo: number
    do {
      if (posicion >= texto.length) return null
      trozo = texto.charCodeAt(posicion++) - 63
      valor |= (trozo & 0x1f) << desplazamiento
      desplazamiento += 5
    } while (trozo >= 0x20)
    // El bit bajo es el signo.
    return valor & 1 ? ~(valor >> 1) : valor >> 1
  }

  while (posicion < texto.length) {
    const dLat = leer()
    const dLon = leer()
    if (dLat === null || dLon === null) break
    lat += dLat
    lon += dLon
    puntos.push([lat / FACTOR, lon / FACTOR])
  }
  return puntos
}
