/** El texto como se compara: sin tildes, mayúsculas, guiones ni espacios. */
export function compactar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\p{M}\p{Pd}\s]/gu, '')
    .toLowerCase()
}

/** Las palabras escritas, ya compactadas; el orden en que se escriben no importa. */
export function palabrasDe(consulta: string): string[] {
  return consulta.split(/\s+/).map(compactar).filter(Boolean)
}

interface Buscable {
  etiqueta: string
  detalle?: string | undefined
}

/** Prepara la lista una sola vez: compactar mil opciones en cada tecla se nota. */
export function indexar<O extends Buscable>(opciones: readonly O[]) {
  return opciones.map((opcion) => ({
    opcion,
    etiqueta: compactar(opcion.etiqueta),
    // El salto separa las dos partes: una palabra no debe coincidir a caballo entre ambas.
    todo: `${compactar(opcion.etiqueta)}\n${compactar(opcion.detalle ?? '')}`,
    inicios: opcion.etiqueta.split(/[\s\p{Pd}]+/u).map(compactar),
  }))
}

/**
 * Las opciones que tienen todas las palabras, en la etiqueta o en el detalle. Primero las que
 * empiezan por lo escrito, después las que tienen una palabra que empieza así y al final el resto;
 * dentro de cada grupo se conserva el orden original.
 */
export function filtrar<O extends Buscable>(
  indice: ReturnType<typeof indexar<O>>,
  consulta: string,
): O[] {
  const palabras = palabrasDe(consulta)
  if (palabras.length === 0) return indice.map((e) => e.opcion)
  const seguido = palabras.join('')
  const grupos: [O[], O[], O[]] = [[], [], []]
  for (const e of indice) {
    if (!palabras.every((p) => e.todo.includes(p))) continue
    const porInicio = palabras.some((p) => e.inicios.some((inicio) => inicio.startsWith(p)))
    grupos[e.etiqueta.startsWith(seguido) ? 0 : porInicio ? 1 : 2].push(e.opcion)
  }
  return grupos.flat()
}

export interface Tramo {
  texto: string
  marcado: boolean
}

/** Parte `texto` en tramos, marcando dónde aparece cada palabra (guiones y tildes incluidos). */
export function resaltar(texto: string, palabras: readonly string[]): Tramo[] {
  // De dónde sale en el original cada carácter del texto compactado.
  const origen: { desde: number; hasta: number }[] = []
  const inicios = new Set<number>()
  let compacto = ''
  let posicion = 0
  let empiezaPalabra = true
  for (const caracter of texto) {
    const hasta = posicion + caracter.length
    const limpio = compactar(caracter)
    if (limpio) {
      if (empiezaPalabra) inicios.add(compacto.length)
      empiezaPalabra = false
      compacto += limpio
      for (let i = 0; i < limpio.length; i++) origen.push({ desde: posicion, hasta })
    } else if (/[\s\p{Pd}]/u.test(caracter)) {
      empiezaPalabra = true
    } else {
      // Una tilde suelta (texto descompuesto) va con su letra.
      const anterior = origen.at(-1)
      if (anterior?.hasta === posicion) anterior.hasta = hasta
    }
    posicion = hasta
  }

  const marcas = new Array<boolean>(texto.length).fill(false)
  for (const palabra of palabras) {
    let elegida = compacto.indexOf(palabra)
    // Mejor la aparición que empieza una palabra: «qui» marca «Quito» y no «Esquina».
    for (let i = elegida; i >= 0; i = compacto.indexOf(palabra, i + 1)) {
      if (inicios.has(i)) {
        elegida = i
        break
      }
    }
    const primero = origen[elegida]
    const ultimo = origen[elegida + palabra.length - 1]
    if (primero && ultimo) marcas.fill(true, primero.desde, ultimo.hasta)
  }

  const tramos: Tramo[] = []
  for (let i = 0; i < texto.length; i++) {
    const marcado = marcas[i] === true
    const actual = tramos.at(-1)
    if (actual?.marcado === marcado) actual.texto += texto[i]
    else tramos.push({ texto: texto[i] as string, marcado })
  }
  return tramos
}
