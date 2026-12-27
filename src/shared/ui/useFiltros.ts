import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useFilasPorPagina } from './filasPorPagina'
import { aplicadosDe, leerFiltros, parametrosDe, type Filtro } from './filtros'
import { useValorDiferido } from './useValorDiferido'

/** El parámetro de la página; en la dirección empieza en 1, dentro en 0. */
const PAGINA = 'pagina'

function leerPagina(valor: string | null): number {
  const n = Number(valor)
  return Number.isSafeInteger(n) && n > 1 ? n - 1 : 0
}

/**
 * Filtros, búsqueda y página de una lista, guardados en la dirección. Los parámetros ajenos no se
 * tocan; cambiar un filtro vuelve a la página 1; la búsqueda reemplaza la entrada del historial y
 * lo demás añade una.
 */
export function useFiltros<P extends string>(filtros: readonly Filtro<P>[]) {
  const [params, setParams] = useSearchParams()
  const tamano = useFilasPorPagina()
  const pagina = leerPagina(params.get(PAGINA))
  const lectura = leerFiltros(filtros, params)
  const aplicados = aplicadosDe(filtros, lectura)

  const escribirDireccion = useCallback(
    (cambios: Record<string, string | null | undefined>, reemplazar: boolean) => {
      setParams(
        (actuales) => {
          const nuevos = new URLSearchParams(actuales)
          for (const [nombre, valor] of Object.entries(cambios)) {
            if (valor) nuevos.set(nombre, valor)
            else nuevos.delete(nombre)
          }
          return nuevos
        },
        { replace: reemplazar },
      )
    },
    [setParams],
  )

  const irA = useCallback(
    (destino: number, reemplazar = false) =>
      escribirDireccion({ [PAGINA]: destino > 0 ? String(destino + 1) : null }, reemplazar),
    [escribirDireccion],
  )

  const cambiar = useCallback(
    (cambios: Partial<Record<P, string | null>>, reemplazar = false) =>
      escribirDireccion({ ...cambios, [PAGINA]: null }, reemplazar),
    [escribirDireccion],
  )

  // La caja de búsqueda escribe en la dirección cuando se deja de teclear.
  const buscado = filtros.find((f) => f.tipo === 'busqueda')?.param
  const enDireccion = (buscado && lectura.valores[buscado]) || ''
  const [texto, setTexto] = useState(enDireccion)
  const [visto, setVisto] = useState(enDireccion)
  // La dirección cambió por fuera (volver atrás, un enlace): la caja la sigue.
  if (enDireccion !== visto) {
    setVisto(enDireccion)
    if (enDireccion !== texto.trim()) setTexto(enDireccion)
  }
  const diferido = useValorDiferido(texto.trim())
  useEffect(() => {
    if (!buscado || diferido !== texto.trim() || diferido === enDireccion) return
    cambiar({ [buscado]: diferido } as Partial<Record<P, string>>, true)
  }, [diferido, texto, enDireccion, buscado, cambiar])

  const limpiar = () => {
    setTexto('')
    const todos = filtros.flatMap(parametrosDe)
    cambiar(Object.fromEntries(todos.map((p) => [p, null])) as Partial<Record<P, null>>)
  }

  // Al cambiar las filas por página, la primera que se veía sigue en pantalla.
  const tamanoPrevio = useRef(tamano)
  useEffect(() => {
    if (tamanoPrevio.current === tamano) return
    const destino = Math.floor((pagina * tamanoPrevio.current) / tamano)
    tamanoPrevio.current = tamano
    if (destino !== pagina) irA(destino, true)
  }, [tamano, pagina, irA])

  return {
    ...lectura,
    definicion: filtros,
    aplicados,
    hayFiltros: aplicados.length > 0 || enDireccion !== '',
    texto,
    escribir: setTexto,
    cambiar,
    limpiar,
    pagina,
    tamano,
    irA,
  }
}

export type Filtrado<P extends string = string> = ReturnType<typeof useFiltros<P>>
