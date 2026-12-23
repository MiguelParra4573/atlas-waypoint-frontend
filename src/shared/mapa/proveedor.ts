/**
 * Proveedor de mapa elegido por configuración (variables VITE_MAPA_*), sin tocar código.
 *
 * Sin variables se usa OpenStreetMap, solo para desarrollo: su política de teselas no permite uso
 * comercial intensivo. Para producción, definir VITE_MAPA_TESELAS_URL con un proveedor contratado.
 */
export interface EntornoMapa {
  VITE_MAPA_TESELAS_URL?: string
  VITE_MAPA_CLAVE?: string
  VITE_MAPA_ATRIBUCION?: string
  VITE_MAPA_TAMANO_TESELA?: string
  VITE_MAPA_ZOOM_MAXIMO?: string
  VITE_MAPA_TRAFICO_URL?: string
  VITE_MAPA_TRAFICO_ATRIBUCION?: string
}

export interface CapaTeselas {
  url: string
  attribution: string
  tileSize: number
  zoomOffset: number
  maxZoom: number
}

export interface ProveedorMapa {
  base: CapaTeselas
  trafico: CapaTeselas | null
}

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATRIBUCION = '&copy; OpenStreetMap contributors'
const ZOOM_POR_DEFECTO = 19

function vacio(valor: string | undefined): string | undefined {
  const limpio = valor?.trim()
  return limpio ? limpio : undefined
}

function conClave(url: string, clave: string | undefined): string {
  return clave ? url.replaceAll('{key}', encodeURIComponent(clave)) : url
}

function entero(valor: string | undefined, porDefecto: number): number {
  const n = Number(vacio(valor))
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : porDefecto
}

function capa(url: string, atribucion: string, tamano: number, zoomMaximo: number): CapaTeselas {
  const grande = tamano === 512
  return {
    url,
    attribution: atribucion,
    tileSize: grande ? 512 : 256,
    zoomOffset: grande ? -1 : 0,
    maxZoom: zoomMaximo,
  }
}

export function leerProveedor(env: EntornoMapa): ProveedorMapa {
  const clave = vacio(env.VITE_MAPA_CLAVE)
  const tamano = entero(env.VITE_MAPA_TAMANO_TESELA, 256)
  const zoomMaximo = entero(env.VITE_MAPA_ZOOM_MAXIMO, ZOOM_POR_DEFECTO)
  const urlBase = vacio(env.VITE_MAPA_TESELAS_URL)
  const urlTrafico = vacio(env.VITE_MAPA_TRAFICO_URL)

  const base = urlBase
    ? capa(conClave(urlBase, clave), env.VITE_MAPA_ATRIBUCION ?? '', tamano, zoomMaximo)
    : capa(OSM_URL, env.VITE_MAPA_ATRIBUCION ?? OSM_ATRIBUCION, 256, zoomMaximo)
  const trafico = urlTrafico
    ? capa(conClave(urlTrafico, clave), env.VITE_MAPA_TRAFICO_ATRIBUCION ?? '', tamano, zoomMaximo)
    : null
  return { base, trafico }
}

export const proveedorMapa: ProveedorMapa = leerProveedor(import.meta.env)
