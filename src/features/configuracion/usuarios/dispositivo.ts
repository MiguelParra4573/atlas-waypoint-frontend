/** En orden: cada navegador declara además los nombres de los que imita (Edge dice Chrome). */
const NAVEGADORES: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Version\/[\d.]+.*Safari\//, 'Safari'],
]

/** Android se declara también Linux, y iOS dice «like Mac OS X»: van antes. */
const SISTEMAS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
]

const buscar = (lista: [RegExp, string][], texto: string) =>
  lista.find(([patron]) => patron.test(texto))?.[1]

/** «Chrome en Windows» a partir del `User-Agent`, o lo que se alcance a reconocer. */
export function dispositivoLegible(userAgent: string | null | undefined): string {
  const texto = userAgent ?? ''
  const navegador = buscar(NAVEGADORES, texto)
  const sistema = buscar(SISTEMAS, texto)
  if (navegador) return sistema ? `${navegador} en ${sistema}` : navegador
  return sistema ? `Navegador desconocido en ${sistema}` : 'Dispositivo desconocido'
}
