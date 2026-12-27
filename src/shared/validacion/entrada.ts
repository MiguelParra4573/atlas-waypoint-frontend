/**
 * Filtros de escritura: reciben el texto que el control acaba de tomar (`texto`) y el valor que
 * tenía (`anterior`), y devuelven lo que debe quedar escrito. Solo limitan lo que se teclea o se
 * pega; que el dato sea válido lo deciden los validadores.
 */
export type Filtro = (texto: string, anterior: string) => string

/** Máximos de caracteres, los mismos que admite la API. */
export const LARGO_MAXIMO = {
  nombre: 120,
  nombreRol: 60,
  geocerca: 100,
  correo: 254,
  modelo: 80,
  direccion: 200,
  codigo: 20,
  cedula: 10,
  /** Con `+593`, espacios o guiones; guardado son 10 dígitos. */
  celular: 17,
  cargo: 80,
  imei: 15,
  clave: 72,
} as const

const DECIMALES_COORDENADA = 6

/** Quita lo que no es dígito y recién después recorta: pegar con guiones no pierde dígitos. */
const soloDigitos = (texto: string, maximo: number) => texto.replace(/\D/g, '').slice(0, maximo)

export const filtrarCedula: Filtro = (texto) => soloDigitos(texto, LARGO_MAXIMO.cedula)

/** Dígitos, espacios y guiones, con un `+` solo al inicio (para `+593`). */
export const filtrarCelular: Filtro = (texto) =>
  texto
    .replace(/[^\d\s+-]/g, '')
    .replace(/(?!^)\+/g, '')
    .slice(0, LARGO_MAXIMO.celular)

export const filtrarImei: Filtro = (texto) => soloDigitos(texto, LARGO_MAXIMO.imei)

export const filtrarCodigo: Filtro = (texto) =>
  texto
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '')
    .slice(0, LARGO_MAXIMO.codigo)

export const filtrarCorreo: Filtro = (texto) => texto.replace(/\s/g, '')

/** Letras (con sus marcas, para las tildes), espacio, punto, guion y apóstrofo. */
export const filtrarNombrePersona: Filtro = (texto) =>
  texto.replace(/\s/g, ' ').replace(/[^\p{L}\p{M} .'’-]/gu, '')

/**
 * Placa `ABC-1234`. El guion se pone solo al escribir el primer dígito, así que borrar no queda
 * atrapado. Con un guion ya escrito se conservan los dígitos aunque falte una letra, para poder
 * corregir las letras de una placa completa.
 */
export const filtrarPlaca: Filtro = (texto) => {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9-]/g, '')
  const guion = limpio.indexOf('-')
  let letras = ''
  let digitos = ''
  if (guion >= 0) {
    letras = limpio
      .slice(0, guion)
      .replace(/[^A-Z]/g, '')
      .slice(0, 3)
    digitos = soloDigitos(limpio.slice(guion + 1), 4)
  } else {
    for (const caracter of limpio) {
      const esDigito = caracter >= '0' && caracter <= '9'
      if (!esDigito && letras.length < 3) letras += caracter
      else if (esDigito && letras.length === 3 && digitos.length < 4) digitos += caracter
    }
  }
  if (digitos !== '') return `${letras}-${digitos}`
  return guion >= 0 && letras.length === 3 ? `${letras}-` : letras
}

/**
 * Entero sin signo de hasta `maximoDigitos`. Un texto que no lo es se ignora: quitarle el punto a
 * `1.5` lo convertiría en 15. Un valor cargado más largo se puede acortar borrando.
 */
export function filtrarEntero(maximoDigitos: number): Filtro {
  return (texto, anterior) => {
    const limpio = texto.trim()
    const cabe = limpio.length <= maximoDigitos || limpio.length < anterior.length
    return /^\d*$/.test(limpio) && cabe ? limpio : anterior
  }
}

/** Coordenada a medio escribir (`-`, `-0,`, `-0.18`); los decimales de más se recortan. */
export const filtrarCoordenada: Filtro = (texto, anterior) => {
  const partes = /^(-?\d{0,3})([.,]\d*)?$/.exec(texto.trim())
  if (!partes) return anterior
  const [, entera = '', decimal = ''] = partes
  return entera + decimal.slice(0, DECIMALES_COORDENADA + 1)
}

/** Capacidad y carga en kg: hasta 100000. */
export const filtrarKilos = filtrarEntero(6)

/** Velocidad en km/h: hasta 200. */
export const filtrarKmh = filtrarEntero(3)

/** Radio en metros: hasta 5000. */
export const filtrarMetros = filtrarEntero(4)
