import { apiFetch } from '../../shared/api/http'

interface Pagina<T> {
  items: T[]
  page: number
  size: number
  total: number
}

/** El backend topa `size` en 200 (`PageParams.TAMANO_MAXIMO`). */
export const TAMANO_LISTA = 200
/** Tope de elementos que se cargan de una vez: por encima hace falta buscar en el servidor. */
export const MAXIMO_LISTA = 10_000
/** Páginas pedidas a la vez. */
const EN_PARALELO = 4

export interface OpcionesDeCarga {
  /** La de TanStack Query: cancela las peticiones que ya no interesan. */
  signal?: AbortSignal | undefined
}

/**
 * Todos los elementos de un listado paginado: la primera página y, si hay más, las demás. O la
 * lista entera o un error; nunca una lista recortada como si estuviera completa.
 */
export async function listarTodas<T>(ruta: string, { signal }: OpcionesDeCarga = {}): Promise<T[]> {
  const separador = ruta.includes('?') ? '&' : '?'
  // Si una página falla o se cancela la carga, se abandonan las demás.
  const control = new AbortController()
  const cancelar = () => control.abort(signal?.reason)
  if (signal?.aborted) cancelar()
  signal?.addEventListener('abort', cancelar)
  const pedir = (page: number) =>
    apiFetch<Pagina<T>>(`${ruta}${separador}page=${page}&size=${TAMANO_LISTA}`, {
      signal: control.signal,
    })
  try {
    const primera = await pedir(0)
    if (primera.total > MAXIMO_LISTA) {
      throw new Error(
        `Hay ${primera.total} elementos y solo se pueden cargar ${MAXIMO_LISTA} a la vez.`,
      )
    }
    const paginas = [primera]
    const cuantas = Math.ceil(primera.total / TAMANO_LISTA)
    for (let desde = 1; desde < cuantas; desde += EN_PARALELO) {
      const tanda = Array.from({ length: Math.min(EN_PARALELO, cuantas - desde) }, (_, i) =>
        pedir(desde + i),
      )
      // Por tandas, para no lanzar decenas de peticiones de golpe.
      // oxlint-disable-next-line no-await-in-loop
      paginas.push(...(await Promise.all(tanda)))
    }
    const todas = paginas.flatMap((p) => p.items)
    // El total más bajo visto: borrar algo mientras se carga no es un fallo.
    if (todas.length < Math.min(...paginas.map((p) => p.total))) {
      throw new Error('La lista llegó incompleta. Vuelve a intentarlo.')
    }
    return todas
  } catch (error) {
    control.abort()
    throw error
  } finally {
    signal?.removeEventListener('abort', cancelar)
  }
}
