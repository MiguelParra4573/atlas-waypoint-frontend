import { apiFetch } from '../../shared/api/http'

interface Pagina<T> {
  items: T[]
  page: number
  size: number
  total: number
}

/** El backend topa `size` en 200: se pide la primera página y, si hay más, el resto en paralelo. */
export const TAMANO_LISTA = 200

export async function listarTodas<T>(ruta: string): Promise<T[]> {
  const separador = ruta.includes('?') ? '&' : '?'
  const pedir = (page: number) =>
    apiFetch<Pagina<T>>(`${ruta}${separador}page=${page}&size=${TAMANO_LISTA}`)
  const primera = await pedir(0)
  const faltantes = Math.ceil(primera.total / TAMANO_LISTA) - 1
  const resto = await Promise.all(
    Array.from({ length: Math.max(faltantes, 0) }, (_, i) => pedir(i + 1)),
  )
  return [primera, ...resto].flatMap((p) => p.items)
}
